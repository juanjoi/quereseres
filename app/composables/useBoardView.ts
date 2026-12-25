import {
  STATUSES,
  type Board,
  type BoardView,
  type Color,
  type Label,
  type Person,
  type Status,
  type Task,
  type TaskMoveResult,
  type TaskUpdate,
} from '#shared/schemas'

const STEP = 1024

const view = ref<BoardView | null>(null)
const showAllDone = ref(false)
const filters = reactive({ labelIds: [] as string[], personIds: [] as string[] })
/** True while a card is being dragged, so remote refreshes wait. */
const dragging = ref(false)

/*
 * Changes to a task are applied on screen at once and sent one after another,
 * each with the version the previous one returned, so quick successive edits
 * never trip over each other with a 412.
 */
const queues = new Map<string, Promise<unknown>>()
const queued = new Map<string, number>()

function serial<T>(taskId: string, run: () => Promise<T>): Promise<T> {
  queued.set(taskId, (queued.get(taskId) ?? 0) + 1)
  const next = (queues.get(taskId) ?? Promise.resolve())
    .catch(() => undefined)
    .then(run)
    .finally(() => {
      const left = (queued.get(taskId) ?? 1) - 1
      if (left > 0) {
        queued.set(taskId, left)
      }
      else {
        queued.delete(taskId)
        queues.delete(taskId)
      }
    })
  queues.set(taskId, next)
  return next
}

/*
 * Deleted tasks leave the screen at once, but the deletion is only sent when
 * the Undo notice goes away (RF-51), or when the page closes. Undo just
 * cancels it, so the task keeps its history.
 */
const UNDO_MS = 6000
const pendingDeletes = new Map<string, ReturnType<typeof setTimeout>>()
let flushOnClose = false

function sendDelete(taskId: string, keepalive = false) {
  clearTimeout(pendingDeletes.get(taskId))
  pendingDeletes.delete(taskId)
  // No If-Match: it is optional when deleting, and a queued edit may have changed the version.
  return api(`/api/tasks/${taskId}`, { method: 'DELETE', keepalive })
}

/** Whether more changes for the task are waiting behind the one running. */
function moreQueued(taskId: string) {
  return (queued.get(taskId) ?? 0) > 1
}

/** The open board: its tasks by column and every change made on it, applied optimistically (RNF-05). */
export function useBoardView() {
  const toasts = useToasts()
  const boards = useBoards()
  const sync = useSync()

  const board = computed(() => view.value?.board ?? null)
  const readonlyBoard = computed(() => !sync.online.value)
  const labels = computed(() => view.value?.labels ?? [])
  const people = computed(() => view.value?.people ?? [])
  const filtering = computed(() => filters.labelIds.length > 0 || filters.personIds.length > 0)

  const columns = computed(() => {
    const result: Record<Status, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] }
    for (const task of view.value?.tasks ?? []) {
      if (matchesFilters(task)) result[task.status].push(task)
    }
    for (const status of STATUSES) result[status].sort(compareTasks)
    return result
  })

  function matchesFilters(task: Task) {
    if (filters.labelIds.length && !task.labelIds.some(id => filters.labelIds.includes(id))) return false
    if (filters.personIds.length && !task.personIds.some(id => filters.personIds.includes(id))) return false
    return true
  }

  async function load(id: string) {
    const query = showAllDone.value ? '' : `?doneSince=${encodeURIComponent(daysAgo(DONE_DAYS))}`
    const data = await api<BoardView>(`/api/boards/${id}${query}`)
    data.tasks = data.tasks.filter(task => !pendingDeletes.has(task.id))
    if (view.value?.board.id !== id) {
      filters.labelIds = []
      filters.personIds = []
    }
    view.value = data
  }

  async function reload() {
    if (view.value) await load(view.value.board.id)
  }

  function clear() {
    view.value = null
  }

  /** Shows the error and reloads the board to undo the optimistic change. */
  async function fail(error: unknown) {
    toasts.show(errorMessage(error))
    try {
      await reload()
    }
    catch {
      // Offline: keep what is on screen.
    }
  }

  async function wrote() {
    await sync.acknowledge()
  }

  function replaceTask(task: Task) {
    if (!view.value) return
    view.value.tasks = view.value.tasks.map(t => (t.id === task.id ? task : t))
  }

  function mergeLabels(ids: string[]) {
    // Labels created from names (RF-31) are not in the view yet.
    if (view.value && ids.some(id => !view.value!.labels.some(l => l.id === id))) {
      void api<Label[]>('/api/labels').then((list) => {
        if (view.value) view.value.labels = list
      })
    }
  }

  // Board

  async function renameBoard(title: string) {
    if (!view.value) return
    try {
      const updated = await api<Board>(`/api/boards/${view.value.board.id}`, {
        method: 'PATCH',
        body: { title },
        version: view.value.board.version,
      })
      view.value.board = updated
      boards.upsert(updated)
      await wrote()
      return updated
    }
    catch (error) {
      await fail(error)
    }
  }

  /** Deletes the open board with all its tasks (RF-04). */
  async function deleteBoard() {
    if (!view.value) return false
    const board = view.value.board
    try {
      await api(`/api/boards/${board.id}`, { method: 'DELETE', version: board.version })
      boards.remove(board.id)
      view.value = null
      await wrote()
      return true
    }
    catch (error) {
      await fail(error)
      return false
    }
  }

  // Tasks

  async function createTask(title: string) {
    if (!view.value) return
    const boardId = view.value.board.id
    const now = new Date().toISOString()
    const last = view.value.tasks.filter(t => t.status === 'TODO').reduce((max, t) => Math.max(max, t.position), 0)
    const temp: Task = {
      id: `tmp-${Math.random().toString(36).slice(2)}`,
      boardId,
      title,
      status: 'TODO',
      position: last + STEP,
      labelIds: [...filters.labelIds],
      personIds: [...filters.personIds],
      createdAt: now,
      updatedAt: now,
      statusChangedAt: now,
      version: 1,
    }
    view.value.tasks = [...view.value.tasks, temp]
    try {
      const task = await api<Task>(`/api/boards/${boardId}/tasks`, {
        method: 'POST',
        body: { title, labelIds: temp.labelIds, personIds: temp.personIds },
      })
      if (view.value?.board.id === boardId) {
        view.value.tasks = view.value.tasks.map(t => (t.id === temp.id ? task : t))
      }
      await wrote()
    }
    catch (error) {
      await fail(error)
    }
  }

  function findTask(taskId: string) {
    return view.value?.tasks.find(t => t.id === taskId)
  }

  /**
   * Edits a task in place (RF-12). The change shows at once; what is sent is
   * the task as it stands on screen when its turn comes, so edits made
   * meanwhile are never lost. `labelNames` creates labels that do not exist.
   */
  async function updateTask(
    taskId: string,
    change: { title?: string, labelIds?: string[], personIds?: string[], labelNames?: string[] },
  ) {
    const task = findTask(taskId)
    if (!task || task.id.startsWith('tmp-')) return
    replaceTask({
      ...task,
      ...(change.title !== undefined && { title: change.title }),
      ...(change.labelIds && { labelIds: change.labelIds }),
      ...(change.personIds && { personIds: change.personIds }),
    })

    await serial(taskId, async () => {
      const current = findTask(taskId)
      if (!current || !view.value) return
      const body: TaskUpdate = {}
      if (change.title !== undefined) body.title = current.title
      if (change.labelIds || change.labelNames) body.labelIds = current.labelIds
      if (change.labelNames) body.labelNames = change.labelNames
      if (change.personIds) body.personIds = current.personIds
      const known = new Set(view.value.labels.map(l => l.id))
      try {
        const updated = await api<Task>(`/api/tasks/${taskId}`, { method: 'PATCH', body, version: current.version })
        const created = updated.labelIds.filter(id => !known.has(id))
        const latest = findTask(taskId)
        if (latest && moreQueued(taskId)) {
          // Keep what is on screen; take the new version and any label just created.
          replaceTask({
            ...latest,
            version: updated.version,
            updatedAt: updated.updatedAt,
            labelIds: [...latest.labelIds, ...created.filter(id => !latest.labelIds.includes(id))],
          })
        }
        else {
          replaceTask(updated)
        }
        if (created.length) mergeLabels(updated.labelIds)
        await wrote()
      }
      catch (error) {
        await fail(error)
      }
    })
  }

  /**
   * Moves a task next to its new neighbours in the column as shown. The
   * position is computed here too, so the card stays where it was dropped
   * while the server confirms.
   */
  async function moveTask(taskId: string, status: Status, neighbours: { beforeId?: string, afterId?: string } = {}) {
    const task = view.value?.tasks.find(t => t.id === taskId)
    if (!view.value || !task || task.id.startsWith('tmp-')) return
    const original = { ...task }
    const column = view.value.tasks
      .filter(t => t.status === status && t.id !== taskId)
      .sort((a, b) => a.position - b.position)
    const optimistic: Task = { ...task, status, position: localPosition(column, neighbours) }
    if (status !== task.status) optimistic.statusChangedAt = new Date().toISOString()
    replaceTask(optimistic)
    if (status === 'DONE' && original.status !== 'DONE') {
      void nextTick(() => celebrate(document.querySelector(`[data-id="${taskId}"]`)))
    }

    try {
      const result = await serial(taskId, () => api<TaskMoveResult>(`/api/tasks/${taskId}/move`, {
        method: 'POST',
        body: { status, ...neighbours },
        version: findTask(taskId)?.version ?? original.version,
      }))
      replaceTask(result.task)
      if (result.positions && view.value) {
        const positions = result.positions
        view.value.tasks = view.value.tasks.map(t => (t.id in positions ? { ...t, position: positions[t.id]! } : t))
      }
      await wrote()
    }
    catch (error) {
      await fail(error)
    }
  }

  /** Moves a task one place up or down in its column, for keyboard use (RF-16). */
  async function shiftTask(task: Task, direction: -1 | 1) {
    const column = columns.value[task.status]
    const index = column.findIndex(t => t.id === task.id)
    const target = column[index + direction]
    if (!target) return
    await moveTask(task.id, task.status, direction < 0 ? { beforeId: target.id } : { afterId: target.id })
  }

  /** Takes the task off the screen and deletes it once the Undo notice is gone (RF-50, RF-51). */
  function deleteTask(task: Task) {
    if (!view.value || pendingDeletes.has(task.id)) return
    const boardId = view.value.board.id
    view.value.tasks = view.value.tasks.filter(t => t.id !== task.id)
    watchForClose()
    pendingDeletes.set(task.id, setTimeout(async () => {
      try {
        await serial(task.id, () => sendDelete(task.id))
        await wrote()
      }
      catch (error) {
        // Already gone elsewhere: nothing to undo on screen.
        if (!(error instanceof ApiError && error.status === 404)) await fail(error)
      }
    }, UNDO_MS))
    toasts.show('Tarea eliminada.', {
      label: 'Deshacer',
      run: () => {
        if (!pendingDeletes.has(task.id)) return
        clearTimeout(pendingDeletes.get(task.id))
        pendingDeletes.delete(task.id)
        if (view.value?.board.id === boardId) view.value.tasks = [...view.value.tasks, task]
      },
    }, UNDO_MS)
  }

  /** Closing the app sends the deletions still waiting for their Undo notice. */
  function watchForClose() {
    if (flushOnClose) return
    flushOnClose = true
    window.addEventListener('pagehide', () => {
      for (const taskId of [...pendingDeletes.keys()]) void sendDelete(taskId, true).catch(() => undefined)
    })
  }

  // Labels and people (RF-32, RF-41), managed from the pickers on the cards.

  /** Refreshes both lists after a change, and the tasks, which a deletion touches. */
  async function catalogChanged() {
    await wrote()
    try {
      await reload()
    }
    catch {
      // Offline: keep what is on screen.
    }
  }

  async function createCatalogItem(kind: 'labels' | 'people', input: { name: string, color: Color }) {
    try {
      const item = await api<Label | Person>(`/api/${kind}`, { method: 'POST', body: input })
      if (view.value) {
        const list = [...view.value[kind], item].sort((a, b) => a.name.localeCompare(b.name, 'es'))
        if (kind === 'labels') view.value.labels = list
        else view.value.people = list
      }
      await wrote()
      return item
    }
    catch (error) {
      toasts.show(errorMessage(error))
    }
  }

  async function updateCatalogItem(kind: 'labels' | 'people', id: string, input: { name: string, color: Color }) {
    try {
      await api(`/api/${kind}/${id}`, { method: 'PATCH', body: input })
      await catalogChanged()
      return true
    }
    catch (error) {
      toasts.show(errorMessage(error))
      return false
    }
  }

  async function deleteCatalogItem(kind: 'labels' | 'people', id: string) {
    try {
      await api(`/api/${kind}/${id}`, { method: 'DELETE' })
      if (kind === 'labels') filters.labelIds = filters.labelIds.filter(other => other !== id)
      else filters.personIds = filters.personIds.filter(other => other !== id)
      await catalogChanged()
    }
    catch (error) {
      toasts.show(errorMessage(error))
    }
  }

  async function toggleAllDone() {
    showAllDone.value = !showAllDone.value
    await reload()
  }

  return {
    view,
    board,
    readonlyBoard,
    labels,
    people,
    columns,
    filters,
    filtering,
    showAllDone: readonly(showAllDone),
    dragging,
    load,
    reload,
    clear,
    renameBoard,
    deleteBoard,
    createCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    createTask,
    updateTask,
    moveTask,
    shiftTask,
    deleteTask,
    toggleAllDone,
  }
}

function compareTasks(a: Task, b: Task) {
  if (a.status === 'DONE') return b.statusChangedAt.localeCompare(a.statusChangedAt)
  return a.position - b.position
}

/** Same rule as the server: midpoint between the neighbours, or one step past the ends. */
function localPosition(column: Task[], { beforeId, afterId }: { beforeId?: string, afterId?: string }): number {
  let lower: number | undefined
  let upper: number | undefined
  const index = column.findIndex(t => t.id === (beforeId ?? afterId))
  if (beforeId && index >= 0) {
    lower = column[index - 1]?.position
    upper = column[index]!.position
  }
  else if (afterId && index >= 0) {
    lower = column[index]!.position
    upper = column[index + 1]?.position
  }
  else {
    lower = column.at(-1)?.position
  }
  if (lower === undefined && upper === undefined) return STEP
  if (upper === undefined) return lower! + STEP
  if (lower === undefined) return upper - STEP
  return (lower + upper) / 2
}
