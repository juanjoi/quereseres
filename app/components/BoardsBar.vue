<script setup lang="ts">
const { boards, create } = useBoards()
const toasts = useToasts()
const route = useRoute()

const adding = ref(false)
const saving = ref(false)
const title = ref('')
const input = ref<HTMLInputElement>()

async function startAdding() {
  adding.value = true
  await nextTick()
  input.value?.focus()
}

async function submit() {
  const value = title.value.trim()
  if (saving.value) return
  if (!value) {
    adding.value = false
    return
  }
  saving.value = true
  try {
    const board = await create(value)
    title.value = ''
    adding.value = false
    await navigateTo(`/boards/${board.id}`)
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <nav
    class="boards"
    aria-label="Paneles"
  >
    <ul>
      <li
        v-for="board in boards"
        :key="board.id"
      >
        <NuxtLink
          :to="`/boards/${board.id}`"
          class="board-link"
          :aria-current="route.params.id === board.id ? 'page' : undefined"
        >
          {{ board.title }}
        </NuxtLink>
      </li>
      <li v-if="adding">
        <form @submit.prevent="submit">
          <label
            class="visually-hidden"
            for="new-board"
          >Título del panel nuevo</label>
          <input
            id="new-board"
            ref="input"
            v-model="title"
            class="input"
            maxlength="100"
            placeholder="Título del panel"
            @blur="submit"
            @keydown.esc="adding = false"
          >
        </form>
      </li>
      <li v-else>
        <button
          class="btn btn-ghost"
          @click="startAdding"
        >
          <span aria-hidden="true">＋</span> Panel
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.boards { overflow-x: auto; scrollbar-width: thin; }
ul { display: flex; gap: 0.25rem; list-style: none; margin: 0; padding: 0; align-items: center; }
li { flex: none; }
.board-link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap);
  padding: 0 0.9rem;
  border-radius: 999px;
  color: var(--text);
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
}
.board-link:hover { background: var(--surface-2); }
.board-link[aria-current="page"] { background: var(--accent); color: var(--accent-text); box-shadow: 0 3px 0 rgb(0 0 0 / 0.15); }
.input { width: 12rem; }
</style>
