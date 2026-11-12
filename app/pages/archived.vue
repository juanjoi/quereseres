<script setup lang="ts">
import type { Board } from '#shared/schemas'

useHead({ title: 'Paneles archivados · Quereseres' })

const toasts = useToasts()
const boards = useBoards()
const archived = ref<Board[] | null>(null)

async function load() {
  try {
    const all = await api<Board[]>('/api/boards?includeArchived=true')
    archived.value = all.filter(b => b.archivedAt).sort((a, b) => b.archivedAt!.localeCompare(a.archivedAt!))
  }
  catch (error) {
    archived.value = []
    toasts.show(errorMessage(error))
  }
}

onMounted(load)

async function unarchive(board: Board) {
  try {
    const updated = await api<Board>(`/api/boards/${board.id}`, { method: 'PATCH', body: { archived: false }, version: board.version })
    boards.upsert(updated)
    toasts.show(`«${board.title}» vuelve a la lista de paneles.`)
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
    await load()
  }
}

async function remove(board: Board) {
  if (!confirm(`¿Borrar definitivamente «${board.title}»? Se borran también todas sus tareas, su historial y las que estén en la papelera. No se puede deshacer.`)) return
  try {
    await api(`/api/boards/${board.id}`, { method: 'DELETE', version: board.version })
    toasts.show('Panel borrado.')
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
    await load()
  }
}
</script>

<template>
  <div class="page">
    <h1>Paneles archivados</h1>
    <p
      v-if="archived === null"
      class="empty"
    >
      Cargando…
    </p>
    <p
      v-else-if="archived.length === 0"
      class="empty"
    >
      No hay paneles archivados.
    </p>
    <ul
      v-else
      class="list"
    >
      <li
        v-for="board in archived"
        :key="board.id"
        class="list-item"
      >
        <span class="grow">
          <NuxtLink :to="`/boards/${board.id}`">{{ board.title }}</NuxtLink>
          <br>
          <span class="muted">Archivado {{ formatRelative(board.archivedAt!) }}</span>
        </span>
        <button
          class="btn"
          @click="unarchive(board)"
        >
          Desarchivar
        </button>
        <button
          class="btn btn-danger"
          @click="remove(board)"
        >
          Borrar
        </button>
      </li>
    </ul>
  </div>
</template>
