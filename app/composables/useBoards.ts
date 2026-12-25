import type { Board } from '#shared/schemas'

const boards = ref<Board[]>([])
const loaded = ref(false)

const LAST_BOARD_KEY = 'quereseres:last-board'

/** The boards for the bar at the top (RF-01) and the last one opened on this device (RF-05). */
export function useBoards() {
  async function load() {
    boards.value = await api<Board[]>('/api/boards')
    loaded.value = true
  }

  async function create(title: string) {
    const board = await api<Board>('/api/boards', { method: 'POST', body: { title } })
    boards.value = [...boards.value, board]
    return board
  }

  /** Keeps the list in step with a board changed elsewhere in the app. */
  function upsert(board: Board) {
    if (boards.value.some(b => b.id === board.id)) {
      boards.value = boards.value.map(b => (b.id === board.id ? board : b))
    }
    else {
      boards.value = [...boards.value, board].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }
  }

  function remove(id: string) {
    boards.value = boards.value.filter(b => b.id !== id)
  }

  function lastBoardId(): string | null {
    try {
      return localStorage.getItem(LAST_BOARD_KEY)
    }
    catch {
      return null
    }
  }

  function rememberBoard(id: string) {
    try {
      localStorage.setItem(LAST_BOARD_KEY, id)
    }
    catch {
      // Private mode: nothing to remember.
    }
  }

  return { boards: readonly(boards), loaded: readonly(loaded), load, create, upsert, remove, lastBoardId, rememberBoard }
}
