import {
  COLORS,
  dataSchema,
  type Board,
  type BoardCreate,
  type BoardUpdate,
  type BoardView,
  type Color,
  type Data,
  type Label,
  type LabelCreate,
  type LabelUpdate,
  type Person,
  type PersonCreate,
  type PersonUpdate,
  type Status,
  type Task,
  type TaskChanges,
  type TaskEvent,
  type TaskMove,
  type TaskMoveResult,
  type TaskRestore,
  type TrashItem,
} from '#shared/schemas'
import type { Store } from '../storage/types'
import { migrate } from '../storage/migrations'
import { AppError, badRequest, conflict } from './errors'
import { ulid } from './ulid'

/** Gap between consecutive positions when appending or renumbering a column. */
export const POSITION_STEP = 1024
/** Below this gap between neighbours the column is renumbered. */
const MIN_GAP = 1e-6

/** Value of an `If-Match` header: a version, `*` or absent. */
export type IfMatch = number | '*' | undefined

type TaskInput = {
  title?: string
  labelIds?: string[]
  labelNames?: string[]
  personIds?: string[]
}

/** Business rules of Quereseres, independent from HTTP and from the storage backend. */
export class Service {
  constructor(
    private readonly store: Store,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  get revision() {
    return this.store.revision
  }

  private now() {
    return this.clock().toISOString()
  }

  // Boards

  listBoards(includeArchived = false): Board[] {
    return this.store.read(data =>
      data.boards
        .filter(board => includeArchived || !board.archivedAt)
        .toSorted(byCreatedAt),
    )
  }

  createBoard(input: BoardCreate): Promise<Board> {
    return this.store.write((data) => {
      const now = this.now()
      const board: Board = { id: ulid(), title: input.title, createdAt: now, updatedAt: now, archivedAt: null, version: 1 }
      data.boards.push(board)
      return board
    })
  }

  getBoardView(id: string, doneSince?: string): BoardView {
    return this.store.read((data) => {
      const board = findBoard(data, id)
      const tasks = data.tasks
        .filter(task => task.boardId === id && !task.deletedAt)
        .filter(task => task.status !== 'DONE' || !doneSince || task.statusChangedAt >= doneSince)
      return {
        board,
        tasks: sortTasks(tasks),
        labels: sortByName(data.labels),
        people: sortByName(data.people),
      }
    })
  }

  updateBoard(id: string, ifMatch: IfMatch, input: BoardUpdate): Promise<Board> {
    return this.store.write((data) => {
      const board = findBoard(data, id)
      checkVersion(board, ifMatch, true)
      let changed = false
      if (input.title !== undefined && input.title !== board.title) {
        board.title = input.title
        changed = true
      }
      if (input.archived !== undefined && input.archived !== Boolean(board.archivedAt)) {
        board.archivedAt = input.archived ? this.now() : null
        changed = true
      }
      if (changed) {
        board.version++
        board.updatedAt = this.now()
      }
      return board
    })
  }

  deleteBoard(id: string, ifMatch: IfMatch): Promise<void> {
    return this.store.write((data) => {
      const board = findBoard(data, id)
      checkVersion(board, ifMatch, false)
      if (!board.archivedAt) throw conflict('board_not_archived', 'Only archived boards can be deleted')
      const taskIds = new Set(data.tasks.filter(task => task.boardId === id).map(task => task.id))
      data.boards = data.boards.filter(b => b.id !== id)
      data.tasks = data.tasks.filter(task => !taskIds.has(task.id))
      data.events = data.events.filter(event => !taskIds.has(event.taskId))
    })
  }

  // Tasks

  getTask(id: string): Task {
    return this.store.read(data => findTask(data, id))
  }

  createTask(boardId: string, input: TaskInput & { title: string }): Promise<Task> {
    return this.store.write((data) => {
      const board = findActiveBoard(data, boardId)
      const now = this.now()
      const task: Task = {
        id: ulid(),
        boardId,
        title: input.title,
        status: 'TODO',
        position: endOfColumn(data, boardId, 'TODO'),
        labelIds: this.resolveLabels(data, input.labelIds, input.labelNames),
        personIds: resolvePeople(data, input.personIds),
        createdAt: now,
        updatedAt: now,
        statusChangedAt: now,
        deletedAt: null,
        version: 1,
      }
      data.tasks.push(task)
      this.addEvent(data, task.id, { type: 'created' })
      board.updatedAt = now
      return task
    })
  }

  updateTask(id: string, ifMatch: IfMatch, input: TaskInput): Promise<Task> {
    return this.store.write((data) => {
      const task = findLiveTask(data, id)
      checkVersion(task, ifMatch, true)
      const board = findActiveBoard(data, task.boardId)
      const changes: TaskChanges = {}

      if (input.title !== undefined && input.title !== task.title) {
        changes.title = { from: task.title, to: input.title }
        task.title = input.title
      }
      if (input.labelIds !== undefined || input.labelNames !== undefined) {
        const labelIds = this.resolveLabels(data, input.labelIds ?? [], input.labelNames)
        if (!sameIds(labelIds, task.labelIds)) {
          changes.labels = { from: names(data.labels, task.labelIds), to: names(data.labels, labelIds) }
          task.labelIds = labelIds
        }
      }
      if (input.personIds !== undefined) {
        const personIds = resolvePeople(data, input.personIds)
        if (!sameIds(personIds, task.personIds)) {
          changes.people = { from: names(data.people, task.personIds), to: names(data.people, personIds) }
          task.personIds = personIds
        }
      }

      if (Object.keys(changes).length > 0) {
        const now = this.now()
        task.version++
        task.updatedAt = now
        board.updatedAt = now
        this.addEvent(data, task.id, { type: 'edited', changes })
      }
      return task
    })
  }

  moveTask(id: string, ifMatch: IfMatch, input: TaskMove): Promise<TaskMoveResult> {
    return this.store.write((data) => {
      const task = findLiveTask(data, id)
      checkVersion(task, ifMatch, true)
      const board = findActiveBoard(data, task.boardId)
      const result: TaskMoveResult = { task }

      if (input.status === 'DONE') {
        // Done is sorted by date, so the position does not matter (RF-18).
        if (task.status !== 'DONE') task.position = endOfColumn(data, task.boardId, 'DONE')
      }
      else {
        const column = columnTasks(data, task.boardId, input.status, task.id)
        let position = positionBetween(column, input)
        if (position === null) {
          result.positions = renumber(column)
          position = positionBetween(column, input)!
        }
        task.position = position
      }

      const now = this.now()
      if (input.status !== task.status) {
        this.addEvent(data, task.id, { type: 'moved', from: task.status, to: input.status })
        task.status = input.status
        task.statusChangedAt = now
      }
      task.version++
      task.updatedAt = now
      board.updatedAt = now
      return result
    })
  }

  deleteTask(id: string, ifMatch: IfMatch): Promise<Task> {
    return this.store.write((data) => {
      const task = findLiveTask(data, id)
      checkVersion(task, ifMatch, false)
      const board = findActiveBoard(data, task.boardId)
      const now = this.now()
      task.deletedAt = now
      task.version++
      task.updatedAt = now
      board.updatedAt = now
      this.addEvent(data, task.id, { type: 'deleted' })
      return task
    })
  }

  listEvents(taskId: string): TaskEvent[] {
    return this.store.read((data) => {
      findTask(data, taskId)
      return data.events.filter(event => event.taskId === taskId).toSorted(byOccurredAt)
    })
  }

  // Trash

  listTrash(): TrashItem[] {
    return this.store.read(data =>
      data.tasks
        .filter(task => task.deletedAt)
        .toSorted((a, b) => b.deletedAt!.localeCompare(a.deletedAt!))
        .map((task) => {
          const board = findBoard(data, task.boardId)
          return { task, board: { id: board.id, title: board.title, archivedAt: board.archivedAt } }
        }),
    )
  }

  restoreTask(id: string, input: TaskRestore): Promise<Task> {
    return this.store.write((data) => {
      const task = findTask(data, id)
      if (!task.deletedAt) throw conflict('task_not_deleted', 'Task is not in the trash')
      const targetId = input.boardId ?? task.boardId
      const original = findBoard(data, task.boardId)
      if (!input.boardId && original.archivedAt) {
        throw conflict('restore_target_required', 'The original board is archived; choose another board')
      }
      const board = findActiveBoard(data, targetId)
      const now = this.now()
      task.boardId = board.id
      task.position = endOfColumn(data, board.id, task.status)
      task.deletedAt = null
      task.version++
      task.updatedAt = now
      board.updatedAt = now
      this.addEvent(data, task.id, { type: 'restored' })
      return task
    })
  }

  purgeTask(id: string): Promise<void> {
    return this.store.write((data) => {
      const task = findTask(data, id)
      if (!task.deletedAt) throw conflict('task_not_deleted', 'Task is not in the trash')
      removeTasks(data, new Set([id]))
    })
  }

  emptyTrash(): Promise<number> {
    return this.store.write((data) => {
      const ids = new Set(data.tasks.filter(task => task.deletedAt).map(task => task.id))
      removeTasks(data, ids)
      return ids.size
    })
  }

  /** Removes tasks that have been in the trash longer than the retention period (RF-55). */
  async purgeExpired(retentionDays: number): Promise<number> {
    const limit = new Date(this.clock().getTime() - retentionDays * 86_400_000).toISOString()
    const expired = this.store.read(data => data.tasks.some(task => task.deletedAt && task.deletedAt < limit))
    if (!expired) return 0
    return this.store.write((data) => {
      const ids = new Set(data.tasks.filter(task => task.deletedAt && task.deletedAt < limit).map(task => task.id))
      removeTasks(data, ids)
      return ids.size
    })
  }

  // Labels

  listLabels(): Label[] {
    return this.store.read(data => sortByName(data.labels))
  }

  createLabel(input: LabelCreate): Promise<Label> {
    return this.store.write((data) => {
      ensureUniqueLabel(data, input.name)
      const label: Label = { id: ulid(), name: input.name, color: input.color }
      data.labels.push(label)
      return label
    })
  }

  updateLabel(id: string, input: LabelUpdate): Promise<Label> {
    return this.store.write((data) => {
      const label = findIn(data.labels, id, 'label_not_found', 'Label')
      if (input.name !== undefined) {
        ensureUniqueLabel(data, input.name, id)
        label.name = input.name
      }
      if (input.color !== undefined) label.color = input.color
      return label
    })
  }

  deleteLabel(id: string): Promise<void> {
    return this.store.write((data) => {
      findIn(data.labels, id, 'label_not_found', 'Label')
      this.detach(data, 'labelIds', 'labels', id)
      data.labels = data.labels.filter(label => label.id !== id)
    })
  }

  // People

  listPeople(): Person[] {
    return this.store.read(data => sortByName(data.people))
  }

  createPerson(input: PersonCreate): Promise<Person> {
    return this.store.write((data) => {
      const person: Person = { id: ulid(), name: input.name, color: input.color }
      data.people.push(person)
      return person
    })
  }

  updatePerson(id: string, input: PersonUpdate): Promise<Person> {
    return this.store.write((data) => {
      const person = findIn(data.people, id, 'person_not_found', 'Person')
      if (input.name !== undefined) person.name = input.name
      if (input.color !== undefined) person.color = input.color
      return person
    })
  }

  deletePerson(id: string): Promise<void> {
    return this.store.write((data) => {
      findIn(data.people, id, 'person_not_found', 'Person')
      this.detach(data, 'personIds', 'people', id)
      data.people = data.people.filter(person => person.id !== id)
    })
  }

  // Export and import (RNF-23)

  exportData(): Data {
    return this.store.read(data => structuredClone(data) as Data)
  }

  async importData(raw: unknown): Promise<void> {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw badRequest('invalid_import', 'Import must be a JSON object')
    }
    let migrated: Record<string, unknown>
    try {
      migrated = migrate(raw as Record<string, unknown>).data
    }
    catch (error) {
      throw badRequest('invalid_import', (error as Error).message)
    }
    const parsed = dataSchema.safeParse(migrated)
    if (!parsed.success) {
      throw new AppError(400, 'invalid_import', 'Import does not match the data schema', {
        issues: parsed.error.issues.slice(0, 20).map(issue => ({ path: issue.path.join('.'), message: issue.message })),
      })
    }
    const problem = checkIntegrity(parsed.data)
    if (problem) throw badRequest('invalid_import', problem)
    await this.store.replaceAll(parsed.data)
  }

  // Internals

  private addEvent(data: Data, taskId: string, event: Pick<TaskEvent, 'type'> & Partial<TaskEvent>) {
    data.events.push({ id: ulid(), taskId, occurredAt: this.now(), ...event })
  }

  /** Resolves label ids and names, creating labels for names that do not exist (RF-31). */
  private resolveLabels(data: Data, labelIds: string[] = [], labelNames: string[] = []): string[] {
    const ids = labelIds.map(id => findIn(data.labels, id, 'label_not_found', 'Label', 400).id)
    for (const name of labelNames) {
      let label = data.labels.find(l => sameName(l.name, name))
      if (!label) {
        label = { id: ulid(), name, color: leastUsedColor(data.labels) }
        data.labels.push(label)
      }
      ids.push(label.id)
    }
    return [...new Set(ids)]
  }

  /** Removes a label or person from every task, recording an `edited` event in each one. */
  private detach(data: Data, field: 'labelIds' | 'personIds', change: 'labels' | 'people', id: string) {
    const catalog = field === 'labelIds' ? data.labels : data.people
    const now = this.now()
    for (const task of data.tasks) {
      if (!task[field].includes(id)) continue
      const remaining = task[field].filter(other => other !== id)
      this.addEvent(data, task.id, {
        type: 'edited',
        changes: { [change]: { from: names(catalog, task[field]), to: names(catalog, remaining) } },
      })
      task[field] = remaining
      task.version++
      task.updatedAt = now
    }
  }
}

// Lookups

function findIn<T extends { id: string }>(items: T[], id: string, code: AppError['code'], what: string, status = 404): T {
  const item = items.find(i => i.id === id)
  if (!item) throw new AppError(status, code, `${what} not found`)
  return item
}

function findBoard(data: Readonly<Data>, id: string): Board {
  return findIn(data.boards, id, 'board_not_found', 'Board')
}

function findActiveBoard(data: Data, id: string): Board {
  const board = findBoard(data, id)
  if (board.archivedAt) throw conflict('board_archived', 'Board is archived')
  return board
}

function findTask(data: Readonly<Data>, id: string): Task {
  return findIn(data.tasks, id, 'task_not_found', 'Task')
}

function findLiveTask(data: Data, id: string): Task {
  const task = findTask(data, id)
  if (task.deletedAt) throw conflict('task_deleted', 'Task is in the trash')
  return task
}

function resolvePeople(data: Data, personIds: string[] = []): string[] {
  return [...new Set(personIds.map(id => findIn(data.people, id, 'person_not_found', 'Person', 400).id))]
}

// Versions

function checkVersion(entity: { version: number }, ifMatch: IfMatch, required: boolean) {
  if (ifMatch === undefined) {
    if (required) throw new AppError(428, 'if_match_required', 'If-Match header is required')
    return
  }
  if (ifMatch !== '*' && ifMatch !== entity.version) {
    throw new AppError(412, 'version_mismatch', 'The resource has changed', { current: structuredClone(entity) })
  }
}

// Positions

function columnTasks(data: Data, boardId: string, status: Status, excludeId?: string): Task[] {
  return data.tasks
    .filter(task => task.boardId === boardId && task.status === status && !task.deletedAt && task.id !== excludeId)
    .toSorted((a, b) => a.position - b.position)
}

function endOfColumn(data: Data, boardId: string, status: Status): number {
  const column = columnTasks(data, boardId, status)
  return (column.at(-1)?.position ?? 0) + POSITION_STEP
}

/**
 * Position for a task dropped next to its neighbours: right before `beforeId`,
 * right after `afterId`, or at the end. Returns null when the gap is too small.
 */
function positionBetween(column: Task[], { beforeId, afterId }: TaskMove): number | null {
  let lower: number | undefined
  let upper: number | undefined
  if (beforeId) {
    const index = neighbourIndex(column, beforeId)
    lower = column[index - 1]?.position
    upper = column[index]!.position
  }
  else if (afterId) {
    const index = neighbourIndex(column, afterId)
    lower = column[index]!.position
    upper = column[index + 1]?.position
  }
  else {
    lower = column.at(-1)?.position
  }

  if (lower === undefined && upper === undefined) return POSITION_STEP
  if (upper === undefined) return lower! + POSITION_STEP
  if (lower === undefined) return upper - POSITION_STEP
  if (upper - lower < MIN_GAP) return null
  return (lower + upper) / 2
}

function neighbourIndex(column: Task[], id: string): number {
  const index = column.findIndex(task => task.id === id)
  if (index === -1) throw badRequest('invalid_neighbor', 'Neighbour task is not in the target column')
  return index
}

function renumber(column: Task[]): Record<string, number> {
  const positions: Record<string, number> = {}
  column.forEach((task, index) => {
    task.position = (index + 1) * POSITION_STEP
    positions[task.id] = task.position
  })
  return positions
}

// Helpers

function sortTasks(tasks: Task[]): Task[] {
  const order: Record<Status, number> = { TODO: 0, IN_PROGRESS: 1, DONE: 2 }
  return tasks.toSorted((a, b) => {
    if (a.status !== b.status) return order[a.status] - order[b.status]
    if (a.status === 'DONE') return b.statusChangedAt.localeCompare(a.statusChangedAt)
    return a.position - b.position
  })
}

function removeTasks(data: Data, ids: Set<string>) {
  data.tasks = data.tasks.filter(task => !ids.has(task.id))
  data.events = data.events.filter(event => !ids.has(event.taskId))
}

function ensureUniqueLabel(data: Data, name: string, exceptId?: string) {
  if (data.labels.some(label => label.id !== exceptId && sameName(label.name, name))) {
    throw conflict('label_name_taken', 'A label with that name already exists')
  }
}

function leastUsedColor(labels: Label[]): Color {
  const counts = new Map<Color, number>(COLORS.map(color => [color, 0]))
  for (const label of labels) counts.set(label.color, (counts.get(label.color) ?? 0) + 1)
  return COLORS.reduce((best, color) => (counts.get(color)! < counts.get(best)! ? color : best))
}

function names(catalog: { id: string, name: string }[], ids: string[]): string[] {
  return ids.map(id => catalog.find(item => item.id === id)?.name ?? id)
}

function sameName(a: string, b: string) {
  return a.localeCompare(b, 'es', { sensitivity: 'accent' }) === 0
}

function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every(id => b.includes(id))
}

function sortByName<T extends { name: string }>(items: T[]): T[] {
  return items.toSorted((a, b) => a.name.localeCompare(b.name, 'es'))
}

function byCreatedAt(a: { createdAt: string }, b: { createdAt: string }) {
  return a.createdAt.localeCompare(b.createdAt)
}

function byOccurredAt(a: TaskEvent, b: TaskEvent) {
  return a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id)
}

function checkIntegrity(data: Data): string | null {
  const boards = new Set(data.boards.map(b => b.id))
  const tasks = new Set(data.tasks.map(t => t.id))
  const labels = new Set(data.labels.map(l => l.id))
  const people = new Set(data.people.map(p => p.id))
  const allIds = [...data.boards, ...data.tasks, ...data.labels, ...data.people, ...data.events].map(e => e.id)
  if (new Set(allIds).size !== allIds.length) return 'Duplicated ids'
  for (const task of data.tasks) {
    if (!boards.has(task.boardId)) return `Task ${task.id} references a missing board`
    if (task.labelIds.some(id => !labels.has(id))) return `Task ${task.id} references a missing label`
    if (task.personIds.some(id => !people.has(id))) return `Task ${task.id} references a missing person`
  }
  for (const event of data.events) {
    if (!tasks.has(event.taskId)) return `Event ${event.id} references a missing task`
  }
  return null
}
