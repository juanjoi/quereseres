<script setup lang="ts">
import type { Task, TrashItem } from '#shared/schemas'

useHead({ title: 'Papelera · Quereseres' })

const toasts = useToasts()
const boards = useBoards()
const items = ref<TrashItem[] | null>(null)
/** Target board chosen for tasks whose board is archived (RF-53). */
const targets = reactive<Record<string, string>>({})

async function load() {
  try {
    items.value = await api<TrashItem[]>('/api/trash')
  }
  catch (error) {
    items.value = []
    toasts.show(errorMessage(error))
  }
}

onMounted(load)

async function restore(item: TrashItem) {
  const boardId = item.board.archivedAt ? targets[item.task.id] : undefined
  if (item.board.archivedAt && !boardId) {
    toasts.show('Elige a qué panel llevarla.')
    return
  }
  try {
    const task = await api<Task>(`/api/trash/${item.task.id}/restore`, { method: 'POST', body: boardId ? { boardId } : {} })
    const board = boards.boards.value.find(b => b.id === task.boardId)
    toasts.show(`Restaurada en «${board?.title ?? item.board.title}».`)
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
    await load()
  }
}

async function purge(item: TrashItem) {
  if (!confirm(`¿Borrar definitivamente «${item.task.title}» y su historial?`)) return
  try {
    await api(`/api/trash/${item.task.id}`, { method: 'DELETE' })
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}

async function empty() {
  if (!confirm('¿Vaciar la papelera? Las tareas y su historial se borran definitivamente.')) return
  try {
    await api('/api/trash', { method: 'DELETE' })
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}
</script>

<template>
  <div class="page">
    <div class="head">
      <h1>Papelera</h1>
      <button
        v-if="items?.length"
        class="btn btn-danger"
        @click="empty"
      >
        Vaciar
      </button>
    </div>
    <p class="muted">
      Las tareas se borran solas al cabo de un tiempo en la papelera.
    </p>
    <p
      v-if="items === null"
      class="empty"
    >
      Cargando…
    </p>
    <p
      v-else-if="items.length === 0"
      class="empty"
    >
      La papelera está vacía.
    </p>
    <ul
      v-else
      class="list"
    >
      <li
        v-for="item in items"
        :key="item.task.id"
        class="list-item"
      >
        <span class="grow">
          {{ item.task.title }}
          <br>
          <span class="muted">{{ item.board.title }} · {{ STATUS_NAMES[item.task.status] }} · eliminada {{ formatRelative(item.task.deletedAt!) }}</span>
        </span>
        <select
          v-if="item.board.archivedAt"
          v-model="targets[item.task.id]"
          class="input target"
          :aria-label="`Panel al que restaurar «${item.task.title}»`"
        >
          <option
            value=""
            disabled
          >
            Panel archivado: elige otro
          </option>
          <option
            v-for="board in boards.boards.value"
            :key="board.id"
            :value="board.id"
          >
            {{ board.title }}
          </option>
        </select>
        <button
          class="btn"
          @click="restore(item)"
        >
          Restaurar
        </button>
        <button
          class="btn btn-danger"
          @click="purge(item)"
        >
          Borrar
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; }
.target { width: auto; max-width: 14rem; }
</style>
