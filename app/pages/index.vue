<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

const boards = useBoards()
const toasts = useToasts()
const title = ref('')

watchEffect(() => {
  if (!boards.loaded.value) return
  const list = boards.boards.value
  const last = boards.lastBoardId()
  const target = list.find(b => b.id === last) ?? list[0]
  if (target) void navigateTo(`/boards/${target.id}`, { replace: true })
})

async function create() {
  const value = title.value.trim()
  if (!value) return
  try {
    const board = await boards.create(value)
    await navigateTo(`/boards/${board.id}`)
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}
</script>

<template>
  <div class="page">
    <template v-if="boards.loaded.value && boards.boards.value.length === 0">
      <div class="page-title">
        <h1>Te damos la bienvenida a Quereseres</h1>
      </div>
      <p class="page-note">
        Crea un panel para empezar, por ejemplo <em>Casa</em> o <em>Jardín</em>.
      </p>
      <!-- The same row as adding a task: the name and a purple +. -->
      <form
        class="create"
        @submit.prevent="create"
      >
        <label
          class="visually-hidden"
          for="first-board"
        >Título del panel</label>
        <input
          id="first-board"
          v-model="title"
          class="create-input"
          :maxlength="LIMITS.boardTitle"
          placeholder="Título del panel"
          autocomplete="off"
          required
        >
        <button
          class="create-button"
          :disabled="!title.trim()"
        >
          Crear panel
        </button>
      </form>
    </template>
    <p
      v-else
      class="empty"
    >
      Cargando…
    </p>
  </div>
</template>

<style scoped>
.create {
  display: flex;
  height: 3.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.create-input {
  flex: 1;
  min-width: 0;
  padding: 0 1rem;
  border: 0;
  background: none;
  font-size: 1.05rem;
}
.create-input::placeholder { color: var(--text-muted); }
.create-input:focus-visible { outline-offset: -3px; }
.create-button {
  flex: none;
  padding: 0 1.1rem;
  border: 0;
  background: var(--brand);
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}
.create-button:disabled { opacity: 0.45; cursor: default; }
</style>
