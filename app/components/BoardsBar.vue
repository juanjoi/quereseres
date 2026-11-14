<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

const { boards, create } = useBoards()
const toasts = useToasts()
const route = useRoute()

const adding = ref(false)
const input = ref<HTMLInputElement>()
const title = ref('')
const saving = ref(false)

/** Adds a new item in edit mode at the end of the list. */
async function startAdding() {
  title.value = ''
  adding.value = true
  await nextTick()
  input.value?.focus()
  input.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function cancel() {
  adding.value = false
  title.value = ''
}

async function submit() {
  const value = title.value.trim()
  if (saving.value) return
  if (!value) {
    cancel()
    return
  }
  saving.value = true
  try {
    const board = await create(value)
    cancel()
    await navigateTo(`/boards/${board.id}`)
  }
  catch (error) {
    toasts.show(errorMessage(error))
    input.value?.focus()
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <nav
    class="dock glass"
    :class="{ editing: adding }"
    aria-label="Paneles"
  >
    <ul class="items">
      <li
        v-for="board in boards"
        :key="board.id"
      >
        <NuxtLink
          :to="`/boards/${board.id}`"
          class="item"
          :aria-current="route.params.id === board.id ? 'page' : undefined"
          :title="board.title"
        >
          <span
            class="badge"
            :style="colorStyle(boardColor(board.id))"
            aria-hidden="true"
          >{{ initials(board.title) }}</span>
          <span class="label">{{ board.title }}</span>
        </NuxtLink>
      </li>
      <li v-if="adding">
        <form
          class="item new-item"
          @submit.prevent="submit"
        >
          <span
            class="badge new-badge"
            aria-hidden="true"
          >{{ title.trim() ? initials(title) : '…' }}</span>
          <label
            class="visually-hidden"
            for="new-board-title"
          >Título del panel nuevo</label>
          <input
            id="new-board-title"
            ref="input"
            v-model="title"
            class="new-input"
            :maxlength="LIMITS.boardTitle"
            placeholder="Panel nuevo"
            enterkeyhint="done"
            :disabled="saving"
            @blur="submit"
            @keydown.esc.prevent="cancel"
          >
        </form>
      </li>
    </ul>
    <button
      v-if="!adding"
      class="item add"
      title="Panel nuevo"
      @click="startAdding"
    >
      <span
        class="badge add-badge"
        aria-hidden="true"
      >＋</span>
      <span class="label">Panel nuevo</span>
    </button>
  </nav>
</template>

<style scoped>
/*
 * Floating dock. On wide screens it sits vertically centred on the left and
 * shows only the badges; the titles slide out on hover or keyboard focus.
 * On phones it becomes a horizontal dock at the bottom.
 */
.dock {
  position: fixed;
  z-index: 25;
  left: calc(0.75rem + env(safe-area-inset-left));
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.4rem;
  border-radius: 26px;
  max-height: calc(100dvh - var(--safe-top) - 1.5rem);
  transition: background-color 0.2s ease, box-shadow 0.2s ease;
}
/* Unfolded, it covers the cards: solid so the titles read well. */
.dock:hover,
.dock:focus-within {
  background: var(--surface);
  box-shadow: var(--shadow-lift), 0 0 0 1px var(--border);
}
.items {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  /* Room for the selection ring and marker, which the scroll would clip. */
  margin: -6px;
  padding: 6px;
  list-style: none;
  overflow-y: auto;
  scrollbar-width: none;
}
.item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0;
  min-height: 48px;
  padding: 0.2rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--text);
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.2s ease, gap 0.25s ease;
}
.item:hover { background: var(--surface-2); }
.badge {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 14px;
  background: var(--chip-bg);
  color: var(--chip-fg);
  font-size: 0.85rem;
  font-weight: 900;
  transition: border-radius 0.25s ease, transform 0.2s ease, box-shadow 0.2s ease;
}
.item:hover .badge { transform: scale(1.06); }
.item[aria-current="page"] .badge {
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--surface), 0 0 0 5px var(--accent);
}
.item[aria-current="page"]::before {
  content: "";
  position: absolute;
  left: -6px;
  top: 50%;
  width: 4px;
  height: 24px;
  border-radius: 0 4px 4px 0;
  background: var(--accent);
  transform: translateY(-50%);
}
.add-badge {
  background: transparent;
  color: var(--text-muted);
  border: 2px dashed var(--border);
  font-size: 1.1rem;
}
.add:hover .add-badge { color: var(--accent); border-color: var(--accent); }
.label {
  max-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  opacity: 0;
  transition: max-width 0.25s ease, opacity 0.2s ease, padding 0.25s ease;
}
.dock:hover .label,
.dock:focus-within .label {
  max-width: 12rem;
  opacity: 1;
  padding-right: 0.75rem;
}
.dock:hover .item,
.dock:focus-within .item { gap: 0.6rem; }
.items li:first-child .item { margin-top: 0; }

/* New board being typed: the dock stays unfolded while editing. */
.dock.editing { background: var(--surface); box-shadow: var(--shadow-lift), 0 0 0 1px var(--border); }
.dock.editing .label { max-width: 12rem; opacity: 1; padding-right: 0.75rem; }
.dock.editing .item { gap: 0.6rem; }
.new-item { cursor: default; background: var(--accent-soft); }
.new-item:hover { background: var(--accent-soft); }
.new-badge {
  background: var(--surface);
  color: var(--accent);
  border: 2px dashed var(--accent);
  animation: pop-in 0.2s ease-out;
}
.new-input {
  width: 11rem;
  min-height: 40px;
  padding: 0 0.6rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-weight: 700;
  outline: none;
}
.new-input::placeholder { color: var(--text-muted); font-weight: 600; }

@media (max-width: 720px) {
  .dock {
    left: 50%;
    top: auto;
    bottom: calc(0.75rem + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    flex-direction: row;
    max-width: calc(100vw - 1.5rem);
    max-height: none;
  }
  .items { flex-direction: row; overflow-x: auto; overflow-y: hidden; }
  .item[aria-current="page"]::before {
    left: 50%;
    top: auto;
    bottom: -6px;
    width: 24px;
    height: 4px;
    border-radius: 4px 4px 0 0;
    transform: translateX(-50%);
  }
  /* No hover on phones: the open board shows its title. */
  .item[aria-current="page"] { gap: 0.5rem; background: var(--surface-2); }
  .item[aria-current="page"] .label { max-width: 9rem; opacity: 1; padding-right: 0.75rem; }
  .dock:hover .label,
  .dock:focus-within .label { max-width: 0; opacity: 0; padding-right: 0; }
  .dock:hover .item,
  .dock:focus-within .item { gap: 0; }
  .dock:hover .item[aria-current="page"],
  .dock:focus-within .item[aria-current="page"] { gap: 0.5rem; }
  .dock:hover .item[aria-current="page"] .label,
  .dock:focus-within .item[aria-current="page"] .label { max-width: 9rem; opacity: 1; padding-right: 0.75rem; }
  /* Editing on a phone: only the new item unfolds; the rest stay compact. */
  .dock.editing .item:not(.new-item) { gap: 0; }
  .dock.editing .label { max-width: 0; opacity: 0; padding-right: 0; }
  .dock.editing .item[aria-current="page"] { gap: 0; }
  .new-item { gap: 0.4rem; }
  .new-input { width: 9rem; }
}
</style>
