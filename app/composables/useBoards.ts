import type { Board } from '#shared/schemas'

const boards = ref<Board[]>([])
const loaded = ref(false)

const LAST_BOARD_KEY = 'quereseres:last-board'

/** Active boards for the boards bar (RF-01) and the last one opened on this device (RF-05). */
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
    if (board.archivedAt) {
      boards.value = boards.value.filter(b => b.id !== board.id)
    }
    else if (boards.value.some(b => b.id === board.id)) {
      boards.value = boards.value.map(b => (b.id === board.id ? board : b))
    }
    else {
      boards.value = [...boards.value, board].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }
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

  return { boards: readonly(boards), loaded: readonly(loaded), load, create, upsert, lastBoardId, rememberBoard }
}
