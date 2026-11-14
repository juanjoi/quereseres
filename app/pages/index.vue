<script setup lang="ts">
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
      <p
        class="hero"
        aria-hidden="true"
      >
        🏡
      </p>
      <h1>Te damos la bienvenida a Quereseres</h1>
      <p>Crea un panel para empezar, por ejemplo <em>Casa</em> o <em>Jardín</em>.</p>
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
          class="input"
          maxlength="100"
          placeholder="Título del panel"
          required
        >
        <button class="btn btn-primary">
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
.create { display: flex; gap: 0.5rem; }
.hero { font-size: 4rem; margin: 2rem 0 0; line-height: 1; animation: pop-in 0.4s ease-out; }
h1 { font-size: 1.8rem; }
</style>
