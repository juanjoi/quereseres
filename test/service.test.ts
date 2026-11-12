import { beforeEach, describe, expect, it } from 'vitest'
import { AppError } from '../server/domain/errors'
import { Service } from '../server/domain/service'
import { MemoryStore } from '../server/storage/memory'

let clock: Date
let service: Service

const tick = (ms = 1000) => {
  clock = new Date(clock.getTime() + ms)
}

async function rejects(promise: Promise<unknown> | (() => unknown), status: number, code: string) {
  try {
    await (typeof promise === 'function' ? promise() : promise)
  }
  catch (error) {
    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).status).toBe(status)
    expect((error as AppError).code).toBe(code)
    return error as AppError
  }
  throw new Error(`Expected ${code}`)
}

beforeEach(() => {
  clock = new Date('2026-11-12T10:00:00Z')
  service = new Service(new MemoryStore(), () => clock)
})

describe('boards', () => {
  it('creates, renames and archives a board', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    expect(board.version).toBe(1)

    const renamed = await service.updateBoard(board.id, 1, { title: 'Hogar' })
    expect(renamed).toMatchObject({ title: 'Hogar', version: 2 })

    await service.updateBoard(board.id, 2, { archived: true })
    expect(service.listBoards()).toHaveLength(0)
    expect(service.listBoards(true)).toHaveLength(1)
  })

  it('requires a matching version to update', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    await rejects(service.updateBoard(board.id, undefined, { title: 'X' }), 428, 'if_match_required')
    const error = await rejects(service.updateBoard(board.id, 7, { title: 'X' }), 412, 'version_mismatch')
    expect(error.extra.current).toMatchObject({ id: board.id, version: 1 })
  })

  it('does not bump the board version when its tasks change', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    tick()
    await service.createTask(board.id, { title: 'Tarea' })
    const view = service.getBoardView(board.id)
    expect(view.board.version).toBe(1)
    expect(view.board.updatedAt).not.toBe(board.createdAt)
  })

  it('only deletes archived boards, with all their tasks and trash', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const task = await service.createTask(board.id, { title: 'Tarea' })
    const trashed = await service.createTask(board.id, { title: 'Borrada' })
    await service.deleteTask(trashed.id, undefined)

    await rejects(service.deleteBoard(board.id, undefined), 409, 'board_not_archived')
    await service.updateBoard(board.id, 1, { archived: true })
    await service.deleteBoard(board.id, undefined)

    expect(() => service.getTask(task.id)).toThrow(AppError)
    expect(service.listTrash()).toHaveLength(0)
    expect(service.exportData().events).toHaveLength(0)
  })

  it('makes archived boards read-only', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const task = await service.createTask(board.id, { title: 'Tarea' })
    await service.updateBoard(board.id, 1, { archived: true })
    await rejects(service.createTask(board.id, { title: 'Otra' }), 409, 'board_archived')
    await rejects(service.updateTask(task.id, 1, { title: 'X' }), 409, 'board_archived')
    await rejects(service.moveTask(task.id, 1, { status: 'DONE' }), 409, 'board_archived')
    await rejects(service.deleteTask(task.id, undefined), 409, 'board_archived')
  })
})

describe('tasks', () => {
  it('creates tasks at the end of To do with a created event', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const first = await service.createTask(board.id, { title: 'Primera' })
    const second = await service.createTask(board.id, { title: 'Segunda' })
    expect(first.status).toBe('TODO')
    expect(second.position).toBeGreaterThan(first.position)
    expect(service.listEvents(first.id).map(e => e.type)).toEqual(['created'])
  })

  it('creates missing labels from names with the least used colour', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    await service.createLabel({ name: 'compra', color: 'red' })
    const task = await service.createTask(board.id, { title: 'Pan', labelNames: ['Compra', 'urgente'] })
    const labels = service.listLabels()
    expect(labels.map(l => l.name)).toEqual(['compra', 'urgente'])
    expect(task.labelIds).toHaveLength(2)
    expect(labels.find(l => l.name === 'urgente')!.color).toBe('orange')
  })

  it('rejects unknown labels and people', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    await rejects(service.createTask(board.id, { title: 'X', personIds: ['01JAAAAAAAAAAAAAAAAAAAAAAA'] }), 400, 'person_not_found')
  })

  it('records edits with names', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const ana = await service.createPerson({ name: 'Persona 1', color: 'blue' })
    const task = await service.createTask(board.id, { title: 'Antes' })
    const edited = await service.updateTask(task.id, 1, { title: 'Después', personIds: [ana.id] })
    expect(edited.version).toBe(2)
    const event = service.listEvents(task.id).at(-1)!
    expect(event.type).toBe('edited')
    expect(event.changes).toEqual({
      title: { from: 'Antes', to: 'Después' },
      people: { from: [], to: ['Persona 1'] },
    })
  })

  it('does not record an event when nothing changes', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const task = await service.createTask(board.id, { title: 'Igual' })
    const same = await service.updateTask(task.id, 1, { title: 'Igual' })
    expect(same.version).toBe(1)
    expect(service.listEvents(task.id)).toHaveLength(1)
  })

  it('moves tasks between columns, backwards too, recording each move', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const task = await service.createTask(board.id, { title: 'Tarea' })
    tick()
    let moved = (await service.moveTask(task.id, 1, { status: 'DONE' })).task
    expect(moved.statusChangedAt).toBe(clock.toISOString())
    moved = (await service.moveTask(task.id, moved.version, { status: 'TODO' })).task
    const events = service.listEvents(task.id)
    expect(events.filter(e => e.type === 'moved').map(e => [e.from, e.to])).toEqual([['TODO', 'DONE'], ['DONE', 'TODO']])
    expect(moved.status).toBe('TODO')
  })

  it('reorders within a column without recording an event', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const a = await service.createTask(board.id, { title: 'A' })
    const b = await service.createTask(board.id, { title: 'B' })
    const c = await service.createTask(board.id, { title: 'C' })

    await service.moveTask(c.id, 1, { status: 'TODO', beforeId: a.id })
    await service.moveTask(a.id, 1, { status: 'TODO', afterId: b.id })
    const titles = service.getBoardView(board.id).tasks.map(t => t.title)
    expect(titles).toEqual(['C', 'B', 'A'])
    expect(service.listEvents(c.id)).toHaveLength(1)
  })

  it('renumbers a column when positions get too close', async () => {
    const store = new MemoryStore()
    service = new Service(store, () => clock)
    const board = await service.createBoard({ title: 'Casa' })
    const a = await service.createTask(board.id, { title: 'A' })
    const b = await service.createTask(board.id, { title: 'B' })
    const c = await service.createTask(board.id, { title: 'C' })
    await store.write((data) => {
      data.tasks.find(t => t.id === a.id)!.position = 1
      data.tasks.find(t => t.id === b.id)!.position = 1 + 1e-9
    })

    const result = await service.moveTask(c.id, 1, { status: 'TODO', afterId: a.id })
    expect(result.positions).toBeDefined()
    expect(service.getBoardView(board.id).tasks.map(t => t.title)).toEqual(['A', 'C', 'B'])
    expect(service.getTask(b.id).version).toBe(1)
  })

  it('rejects neighbours from another column', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const a = await service.createTask(board.id, { title: 'A' })
    const b = await service.createTask(board.id, { title: 'B' })
    await rejects(service.moveTask(a.id, 1, { status: 'IN_PROGRESS', beforeId: b.id }), 400, 'invalid_neighbor')
  })

  it('sorts Done by arrival, newest first, and filters it by date', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const old = await service.createTask(board.id, { title: 'Vieja' })
    const recent = await service.createTask(board.id, { title: 'Reciente' })
    await service.moveTask(old.id, 1, { status: 'DONE' })
    tick(20 * 86_400_000)
    await service.moveTask(recent.id, 1, { status: 'DONE' })

    expect(service.getBoardView(board.id).tasks.map(t => t.title)).toEqual(['Reciente', 'Vieja'])
    const since = new Date(clock.getTime() - 14 * 86_400_000).toISOString()
    expect(service.getBoardView(board.id, since).tasks.map(t => t.title)).toEqual(['Reciente'])
  })
})

describe('trash', () => {
  it('deletes and restores a task in its column with its history', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const task = await service.createTask(board.id, { title: 'Tarea' })
    await service.moveTask(task.id, 1, { status: 'IN_PROGRESS' })
    await service.deleteTask(task.id, undefined)

    expect(service.getBoardView(board.id).tasks).toHaveLength(0)
    expect(service.listTrash()).toMatchObject([{ task: { id: task.id }, board: { title: 'Casa' } }])

    const restored = await service.restoreTask(task.id, {})
    expect(restored).toMatchObject({ status: 'IN_PROGRESS', deletedAt: null })
    expect(service.listEvents(task.id).map(e => e.type)).toEqual(['created', 'moved', 'deleted', 'restored'])
  })

  it('asks for a target board when the original one is archived', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const other = await service.createBoard({ title: 'Jardín' })
    const task = await service.createTask(board.id, { title: 'Tarea' })
    await service.deleteTask(task.id, undefined)
    await service.updateBoard(board.id, 1, { archived: true })

    await rejects(service.restoreTask(task.id, {}), 409, 'restore_target_required')
    const restored = await service.restoreTask(task.id, { boardId: other.id })
    expect(restored.boardId).toBe(other.id)
  })

  it('purges a task with its history and empties the trash', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const a = await service.createTask(board.id, { title: 'A' })
    const b = await service.createTask(board.id, { title: 'B' })
    await rejects(service.purgeTask(a.id), 409, 'task_not_deleted')
    await service.deleteTask(a.id, undefined)
    await service.deleteTask(b.id, undefined)
    await service.purgeTask(a.id)
    expect(service.exportData().events.some(e => e.taskId === a.id)).toBe(false)
    expect(await service.emptyTrash()).toBe(1)
    expect(service.listTrash()).toHaveLength(0)
  })

  it('purges tasks older than the retention period', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const old = await service.createTask(board.id, { title: 'Vieja' })
    const recent = await service.createTask(board.id, { title: 'Reciente' })
    await service.deleteTask(old.id, undefined)
    tick(25 * 86_400_000)
    await service.deleteTask(recent.id, undefined)
    tick(10 * 86_400_000)

    expect(await service.purgeExpired(30)).toBe(1)
    expect(service.listTrash().map(item => item.task.title)).toEqual(['Reciente'])
  })
})

describe('labels and people', () => {
  it('keeps label names unique regardless of case', async () => {
    await service.createLabel({ name: 'Compra', color: 'red' })
    await rejects(service.createLabel({ name: 'compra', color: 'blue' }), 409, 'label_name_taken')
  })

  it('removes a deleted person from tasks and keeps the name in the history', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    const person = await service.createPerson({ name: 'Persona 1', color: 'blue' })
    const task = await service.createTask(board.id, { title: 'Tarea', personIds: [person.id] })
    await service.deletePerson(person.id)

    const updated = service.getTask(task.id)
    expect(updated.personIds).toEqual([])
    expect(updated.version).toBe(2)
    expect(service.listEvents(task.id).at(-1)!.changes).toEqual({ people: { from: ['Persona 1'], to: [] } })
  })
})

describe('import and export', () => {
  it('round-trips the data', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    await service.createTask(board.id, { title: 'Tarea', labelNames: ['compra'] })
    const exported = service.exportData()

    const other = new Service(new MemoryStore(), () => clock)
    await other.importData(JSON.parse(JSON.stringify(exported)))
    expect(other.exportData()).toEqual(exported)
  })

  it('rejects data with broken references', async () => {
    const board = await service.createBoard({ title: 'Casa' })
    await service.createTask(board.id, { title: 'Tarea' })
    const exported = service.exportData()
    exported.boards = []
    await rejects(service.importData(exported), 400, 'invalid_import')
    await rejects(service.importData({ schemaVersion: 1 }), 400, 'invalid_import')
  })
})

describe('store', () => {
  it('leaves data untouched when a write fails', async () => {
    const store = new MemoryStore()
    service = new Service(store, () => clock)
    await service.createBoard({ title: 'Casa' })
    const revision = service.revision
    await expect(store.write((data) => {
      data.boards = []
      throw new Error('boom')
    })).rejects.toThrow('boom')
    expect(service.listBoards()).toHaveLength(1)
    expect(service.revision).toBe(revision)
  })
})
