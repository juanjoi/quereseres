<script setup lang="ts">
import { VueDraggable, type SortableEvent } from 'vue-draggable-plus'
import { STATUSES, type Status, type Task } from '#shared/schemas'

const route = useRoute()
const store = useBoardView()
const boards = useBoards()
const sync = useSync()
const toasts = useToasts()

const id = computed(() => String(route.params.id))
const loadError = ref<string | null>(null)
const activeTab = ref<Status>('TODO')

const labelsById = computed(() => new Map(store.labels.value.map(l => [l.id, l])))
const peopleById = computed(() => new Map(store.people.value.map(p => [p.id, p])))

watch(id, async (value) => {
  loadError.value = null
  try {
    await store.load(value)
    boards.rememberBoard(value)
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

// Filters (RF-33, RF-42), chosen from the filter cell
const filterable = computed(() => store.labels.value.length > 0 || store.people.value.length > 0)
const filterNames = computed(() => [
  ...store.filters.labelIds.map(id => labelsById.value.get(id)?.name),
  ...store.filters.personIds.map(id => peopleById.value.get(id)?.name),
].filter(Boolean).join(', '))

function clearFilters() {
  store.filters.labelIds.splice(0)
  store.filters.personIds.splice(0)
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
    <p class="back">
      <NuxtLink
        to="/"
        class="btn"
      >
        Volver al inicio
      </NuxtLink>
    </p>
  </div>

  <div
    v-else-if="store.board.value"
    class="board"
  >
    <h1 class="visually-hidden">
      {{ store.board.value.title }}
    </h1>
    <!-- While any filter is on, a row says what is being filtered, with a way to clear it. -->
    <div
      v-if="store.filtering.value"
      class="filtering"
      role="status"
    >
      <span class="filtering-text">Filtrando: <strong>{{ filterNames }}</strong></span>
      <button
        type="button"
        class="filtering-action"
        @click="clearFilters"
      >
        Quitar
      </button>
    </div>

    <div
      class="body"
      :class="{ filterable }"
    >
      <!--
        The column heads: on phones, a sticky row of three cells to choose the
        column; the filter cell goes at its right end. On wider screens the
        columns head themselves and the filter cell sits over the last one.
      -->
      <div class="heads">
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
              :class="`status-${status}`"
              :aria-selected="activeTab === status"
              @click="activeTab = status"
            >
              <span class="tab-name">{{ STATUS_NAMES[status] }}</span>
              <span class="count">{{ store.columns.value[status].length }}</span>
            </button>
          </VueDraggable>
        </div>
        <FilterButton
          v-if="filterable"
          class="filter-slot"
        />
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
        />
      </div>
    </div>
  </div>

  <p
    v-else
    class="empty"
  >
    Cargando…
  </p>
</template>

<style scoped>
.board { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.back { display: flex; justify-content: center; }

/* Filtering: a narrow row in the tint of the filter cell, with Quitar as a cell on the right. */
.filtering {
  display: flex;
  align-items: stretch;
  min-height: 2.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.9rem;
}
.filtering-text {
  flex: 1;
  min-width: 0;
  align-self: center;
  padding: 0.3rem 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.filtering-action {
  flex: none;
  padding: 0 1rem;
  border: 0;
  border-left: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.filtering-action:active { background: color-mix(in srgb, var(--accent) 15%, transparent); }

.body { position: relative; flex: 1; display: flex; flex-direction: column; }
/* Wide screens: only the filter cell shows, over the right end of the last column head. */
.heads {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 5;
  height: calc(3.25rem - 1px);
}
.filterable :deep(.status-DONE .column-title) { padding-right: calc(3.25rem + 1rem); }
.tabs { display: none; }
/* Three columns side by side, edge to edge, split by a line. */
.columns {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
}
.columns > * + * { border-left: 1px solid var(--border); }

/* Phones in portrait: one column at a time, chosen with the row of cells. */
@media (max-width: 720px) {
  /* Phones: the heads become the sticky row, with the filter cell at its right end. */
  .heads {
    position: sticky;
    top: var(--top-height);
    right: auto;
    z-index: 10;
    display: flex;
    height: auto;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .tabs {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .filter-slot { height: auto; }
  .tab-sink { display: grid; }
  .tab-sink + .tab-sink { border-left: 1px solid var(--border); }
  .tab-sink > :not(.tab) { display: none; }
  .tab {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-height: 3.25rem;
    padding: 0 0.3rem;
    border: 0;
    background: none;
    color: var(--text-muted);
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  .tab { min-width: 0; overflow: hidden; }
  .tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .tab:active { background: var(--surface-2); }
  /* The open one takes the tint of its column and the line under it. */
  .tab[aria-selected="true"] { color: var(--text); }
  .tab.status-TODO[aria-selected="true"] { background: var(--todo-bg); }
  .tab.status-IN_PROGRESS[aria-selected="true"] { background: var(--doing-bg); }
  .tab.status-DONE[aria-selected="true"] { background: var(--done-bg); }
  .tab[aria-selected="true"]::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 3px;
    background: var(--brand);
  }
  .tab-sink:has(.ghost) .tab, .tab-sink.sortable-over .tab { box-shadow: inset 0 0 0 3px var(--accent); }
  .count {
    display: grid;
    place-items: center;
    min-width: 1.3rem;
    height: 1.3rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: var(--border-strong);
    color: var(--surface);
    font-size: 0.72rem;
    letter-spacing: 0;
  }
  .tab[aria-selected="true"] .count { background: var(--accent); color: var(--accent-text); }
  .columns { grid-template-columns: 1fr; }
  .columns > * + * { border-left: 0; }
  .columns > :not(.active) { display: none; }
  .columns :deep(.column-title) { display: none; }
}
/* Small phones: tighter letters, so the three names and the filter cell fit. */
@media (max-width: 420px) {
  .tab { gap: 0.3rem; padding: 0 0.2rem; font-size: 0.7rem; letter-spacing: 0.02em; }
}
</style>
