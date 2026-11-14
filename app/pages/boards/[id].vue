<script setup lang="ts">
import { VueDraggable, type SortableEvent } from 'vue-draggable-plus'
import { LIMITS, STATUSES, type Status, type Task } from '#shared/schemas'

const route = useRoute()
const store = useBoardView()
const boards = useBoards()
const sync = useSync()
const toasts = useToasts()

const id = computed(() => String(route.params.id))
const loadError = ref<string | null>(null)
const activeTab = ref<Status>('TODO')
const dialog = ref<{ open: (task: Task) => void }>()

const labelsById = computed(() => new Map(store.labels.value.map(l => [l.id, l])))
const peopleById = computed(() => new Map(store.people.value.map(p => [p.id, p])))

watch(id, async (value) => {
  loadError.value = null
  try {
    await store.load(value)
    if (!store.board.value?.archivedAt) boards.rememberBoard(value)
  }
  catch (error) {
    store.clear()
    loadError.value = errorMessage(error)
  }
}, { immediate: true })

watch(sync.remoteChanges, () => {
  if (!store.dragging.value) store.reload().catch(() => undefined)
})

useHead(() => ({ title: store.board.value ? `${store.board.value.title} · Quereseres` : 'Quereseres' }))

// Rename (RF-03)
const renaming = ref(false)
const newTitle = ref('')
const titleInput = ref<HTMLInputElement>()

async function startRename() {
  if (store.readonlyBoard.value || !store.board.value) return
  newTitle.value = store.board.value.title
  renaming.value = true
  await nextTick()
  titleInput.value?.select()
}

async function rename() {
  if (!renaming.value) return
  renaming.value = false
  const value = newTitle.value.trim()
  if (value && value !== store.board.value?.title) await store.updateBoard({ title: value })
}

// Archive (RF-04)
async function archive() {
  if (!confirm('¿Archivar este panel? Desaparece de la lista, pero se puede recuperar desde «Paneles archivados».')) return
  const updated = await store.updateBoard({ archived: true })
  if (updated) {
    toasts.show('Panel archivado.')
    await navigateTo('/', { replace: true })
  }
}

async function unarchive() {
  const updated = await store.updateBoard({ archived: false })
  if (updated) toasts.show('Panel recuperado.')
}

// Filters (RF-33, RF-42)
function toggleFilter(list: string[], value: string) {
  const index = list.indexOf(value)
  if (index === -1) list.push(value)
  else list.splice(index, 1)
}

// On phones, dropping a card on a column tab moves it there (RNF-01).
const sinks = reactive<Record<Status, Task[]>>({ TODO: [], IN_PROGRESS: [], DONE: [] })

function dropOnTab(status: Status, event: SortableEvent) {
  sinks[status] = []
  const taskId = (event.item as HTMLElement).dataset.id
  if (taskId) {
    void store.moveTask(taskId, status)
    toasts.show(`Movida a ${STATUS_NAMES[status]}.`)
  }
}
</script>

<template>
  <div
    v-if="loadError"
    class="page"
  >
    <p class="empty">
      {{ loadError }}
    </p>
    <NuxtLink
      to="/"
      class="btn"
    >
      Volver al inicio
    </NuxtLink>
  </div>

  <div
    v-else-if="store.board.value"
    class="board"
  >
    <div
      v-if="store.board.value.archivedAt"
      class="archived"
      role="status"
    >
      <span>Panel archivado: solo lectura.</span>
      <button
        class="btn"
        @click="unarchive"
      >
        Desarchivar
      </button>
    </div>

    <header class="board-head">
      <form
        v-if="renaming"
        class="rename"
        @submit.prevent="rename"
      >
        <label
          class="visually-hidden"
          for="board-title"
        >Título del panel</label>
        <input
          id="board-title"
          ref="titleInput"
          v-model="newTitle"
          class="input"
          :maxlength="LIMITS.boardTitle"
          @blur="rename"
          @keydown.esc="renaming = false"
        >
      </form>
      <div
        v-else
        class="title-row"
      >
        <h1 class="board-title">
          <button
            class="title-button"
            :disabled="store.readonlyBoard.value"
            :title="store.readonlyBoard.value ? undefined : 'Cambiar el título'"
            @click="startRename"
          >
            {{ store.board.value.title }}
          </button>
        </h1>
        <button
          v-if="!store.readonlyBoard.value"
          class="archive"
          aria-label="Archivar el panel"
          title="Archivar el panel"
          @click="archive"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="4"
              width="18"
              height="4"
              rx="1.5"
            />
            <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
            <path d="M10 12h4" />
          </svg>
        </button>
      </div>

      <div
        v-if="store.labels.value.length || store.people.value.length"
        class="filters"
        role="group"
        aria-label="Filtrar tareas"
      >
        <button
          v-for="label in store.labels.value"
          :key="label.id"
          class="chip"
          :style="colorStyle(label.color)"
          :aria-pressed="store.filters.labelIds.includes(label.id)"
          @click="toggleFilter(store.filters.labelIds, label.id)"
        >
          {{ label.name }}
        </button>
        <span
          v-if="store.labels.value.length && store.people.value.length"
          class="divider"
          aria-hidden="true"
        />
        <button
          v-for="person in store.people.value"
          :key="person.id"
          class="person-chip"
          :aria-pressed="store.filters.personIds.includes(person.id)"
          @click="toggleFilter(store.filters.personIds, person.id)"
        >
          <span
            class="person-avatar"
            :style="colorStyle(person.color)"
            aria-hidden="true"
          >{{ initials(person.name) }}</span>
          {{ person.name }}
        </button>
      </div>
    </header>

    <div
      class="tabs"
      role="tablist"
      aria-label="Columnas"
    >
      <VueDraggable
        v-for="status in STATUSES"
        :key="status"
        v-model="sinks[status]"
        class="tab-sink"
        draggable=".sink-item"
        :group="{ name: 'tasks', pull: false, put: true }"
        :sort="false"
        :disabled="store.readonlyBoard.value"
        @add="dropOnTab(status, $event)"
      >
        <button
          role="tab"
          class="tab"
          :aria-selected="activeTab === status"
          @click="activeTab = status"
        >
          <span aria-hidden="true">{{ STATUS_EMOJI[status] }}</span>
          {{ STATUS_NAMES[status] }}
          <span class="count">{{ store.columns.value[status].length }}</span>
        </button>
      </VueDraggable>
    </div>

    <div class="columns">
      <KanbanColumn
        v-for="status in STATUSES"
        :key="status"
        :class="{ active: activeTab === status }"
        :status="status"
        :tasks="store.columns.value[status]"
        :labels="labelsById"
        :people="peopleById"
        :readonly="store.readonlyBoard.value"
        @open="dialog?.open($event)"
      />
    </div>

    <TaskDialog
      ref="dialog"
      :labels="store.labels.value"
      :people="store.people.value"
      :readonly="store.readonlyBoard.value"
    />
  </div>

  <p
    v-else
    class="empty"
  >
    Cargando…
  </p>
</template>

<style scoped>
.board { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.5rem; flex: 1; min-height: 0; }
.archived {
  display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
  padding: 0.25rem 0.25rem 0.25rem 1rem; border-radius: var(--radius);
  background: var(--amber-bg); color: var(--amber-fg);
}
.board-head { display: grid; justify-items: center; gap: 0.5rem; }

/* The title stays centred; the archive button hangs off its right side. */
.title-row { position: relative; display: flex; justify-content: center; max-width: calc(100% - 6rem); }
.board-title { font-size: 1.6rem; text-align: center; min-width: 0; }
.title-button {
  border: 0; background: transparent; font-weight: 800; padding: 0.25rem 0.75rem;
  border-radius: 12px; cursor: pointer; min-height: var(--tap); max-width: 100%;
  overflow-wrap: anywhere;
}
.title-button:not(:disabled):hover { background: var(--surface-2); }
.title-button:disabled { cursor: default; color: inherit; }
.archive {
  position: absolute;
  left: calc(100% + 0.25rem);
  top: 50%;
  display: grid;
  place-items: center;
  width: var(--tap);
  height: var(--tap);
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transform: translateY(-50%);
  transition: opacity 0.2s ease, transform 0.2s ease, background-color 0.15s ease, color 0.15s ease;
}
.archive svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.archive:hover { background: var(--accent-soft); color: var(--accent); }
/* With a mouse it only shows on hover; on touch screens it is always there. */
@media (hover: hover) {
  .archive { opacity: 0; transform: translate(-0.5rem, -50%) scale(0.7) rotate(-15deg); }
  .title-row:hover .archive,
  .archive:focus-visible {
    opacity: 1;
    transform: translate(0, -50%) scale(1) rotate(0);
  }
}
.rename { width: min(24rem, 100%); }
.rename .input { text-align: center; font-size: 1.3rem; font-weight: 800; }
.filters { display: flex; gap: 0.35rem; flex-wrap: wrap; justify-content: center; }
.filters .chip, .filters .person-chip { flex: none; max-width: none; }
.divider { flex: none; align-self: center; width: 1px; height: 1.5rem; margin: 0 0.25rem; background: var(--border); }

.tabs { display: none; }
.columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  align-items: start;
}

/* Phones in portrait: one column at a time, chosen with tabs. */
@media (max-width: 720px) {
  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.35rem;
    position: sticky;
    top: calc(var(--safe-top) - 0.5rem);
    z-index: 10;
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    padding: 0.35rem 0;
  }
  .tab-sink { display: grid; }
  .tab-sink > :not(.tab) { display: none; }
  .tab {
    display: flex; align-items: center; justify-content: center; gap: 0.4rem;
    min-height: var(--tap); border: 1px solid var(--border); border-radius: 999px;
    background: var(--surface); font-weight: 700; font-size: 0.9rem; cursor: pointer;
    padding: 0 0.4rem; white-space: nowrap;
  }
  .tab[aria-selected="true"] { background: var(--accent); color: var(--accent-text); border-color: var(--accent); }
  .tab-sink:has(.ghost) .tab, .tab-sink.sortable-over .tab { outline: 3px dashed var(--accent); }
  .count { font-size: 0.75rem; opacity: 0.8; }
  .columns { grid-template-columns: 1fr; }
  .columns > :not(.active) { display: none; }
  .columns :deep(.column-title) { display: none; }
  .filters {
    justify-content: flex-start;
    width: 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
}
</style>
