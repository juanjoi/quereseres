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

// On phones the columns sit side by side in a strip that is swiped (RNF-01):
// the one in sight is the active one, and the dots scroll to the others.
const scroller = ref<HTMLElement>()

function onSwipe() {
  const el = scroller.value
  if (!el || !el.clientWidth) return
  const index = Math.round(el.scrollLeft / el.clientWidth)
  const status = STATUSES[Math.min(Math.max(index, 0), STATUSES.length - 1)]!
  if (status !== activeTab.value) activeTab.value = status
}

function showColumn(status: Status) {
  const el = scroller.value
  activeTab.value = status
  if (!el) return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollTo({ left: STATUSES.indexOf(status) * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
}

// While dragging on a phone, dropping a card on a column cell moves it there.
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
        The column heads. On phones, one sticky row: the name of the column in
        sight, its count and a dot per column (RNF-01), with the filter cell at
        the right end; while a card is dragged, it turns into three cells to
        drop it on another column. On wider screens the columns head
        themselves and only the filter cell shows, over the last one.
      -->
      <div
        class="heads"
        :class="`status-${activeTab}`"
      >
        <div class="column-row">
          <div
            v-show="!store.dragging.value"
            class="column-now"
          >
            <span
              class="column-now-name"
              aria-live="polite"
            >{{ STATUS_NAMES[activeTab] }}</span>
            <span class="count">{{ store.columns.value[activeTab].length }}</span>
            <span
              class="dots"
              role="tablist"
              aria-label="Columnas"
            >
              <button
                v-for="status in STATUSES"
                :key="status"
                type="button"
                role="tab"
                class="dot"
                :aria-selected="activeTab === status"
                :aria-label="`${STATUS_NAMES[status]}, ${store.columns.value[status].length}`"
                @click="showColumn(status)"
              ><span /></button>
            </span>
          </div>
          <div
            v-show="store.dragging.value"
            class="sinks"
          >
            <VueDraggable
              v-for="status in STATUSES"
              :key="status"
              v-model="sinks[status]"
              class="sink"
              :class="`status-${status}`"
              draggable=".sink-item"
              :group="{ name: 'tasks', pull: false, put: true }"
              :sort="false"
              :disabled="store.readonlyBoard.value"
              @add="dropOnTab(status, $event)"
            >
              <span class="sink-name">{{ STATUS_NAMES[status] }}</span>
            </VueDraggable>
          </div>
        </div>
        <FilterButton
          v-if="filterable"
          class="filter-slot"
        />
      </div>

      <div
        ref="scroller"
        class="columns"
        @scroll.passive="onSwipe"
      >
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
.column-row { display: none; }
/* Three columns side by side, edge to edge, split by a line. */
.columns {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
}
.columns > * + * { border-left: 1px solid var(--border); }

/* Phones in portrait: one column in sight, swiped sideways to the others. */
@media (max-width: 720px) {
  .heads {
    --row-bg: var(--surface-2);
    position: sticky;
    top: var(--top-height);
    right: auto;
    z-index: 10;
    display: flex;
    height: 3.25rem;
    border-bottom: 1px solid var(--border);
    background: var(--row-bg);
    transition: background-color 0.3s ease;
  }
  .heads.status-TODO { --row-bg: var(--todo-bg); }
  .heads.status-IN_PROGRESS { --row-bg: var(--doing-bg); }
  .heads.status-DONE { --row-bg: var(--done-bg); }
  .filter-slot { height: 100%; }

  /* The row that opens the column in sight, like the column heads on wide screens. */
  .column-row { flex: 1; min-width: 0; display: flex; }
  .column-now {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0 0 1rem;
    color: var(--text-muted);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .column-now-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count {
    flex: none;
    display: grid;
    place-items: center;
    min-width: 1.4rem;
    height: 1.4rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-text);
    font-size: 0.75rem;
    letter-spacing: 0;
  }
  .status-DONE .count { background: var(--border-strong); color: var(--surface); }
  /* A dot per column; each one is a 44 px target, drawn small. */
  .dots { display: flex; margin-left: auto; height: 100%; }
  .dot {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 100%;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .dots .dot:last-child { width: 2.25rem; padding-right: 0.5rem; }
  .dot span {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--border-strong);
    transition: transform 0.2s ease, background-color 0.2s ease;
  }
  .dot[aria-selected="true"] span { background: var(--brand); transform: scale(1.35); }

  /* While dragging: three cells to drop the card on another column. */
  .sinks {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    background: var(--surface);
  }
  .sink {
    display: grid;
    place-items: center;
    min-width: 0;
    padding: 0 0.3rem;
    color: var(--text-muted);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    overflow: hidden;
  }
  .sink + .sink { border-left: 1px solid var(--border); }
  .sink.status-TODO { background: var(--todo-bg); }
  .sink.status-IN_PROGRESS { background: var(--doing-bg); }
  .sink.status-DONE { background: var(--done-bg); }
  .sink-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* The dragged copy is not shown inside the cell: the cell lights up instead. */
  .sink > :not(.sink-name) { display: none; }
  .sink:has(.ghost), .sink.sortable-over { box-shadow: inset 0 0 0 3px var(--accent); color: var(--text); }

  /* The strip: each column as wide as the screen, snapping into place. */
  .columns {
    display: flex;
    align-items: flex-start;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
  }
  .columns::-webkit-scrollbar { display: none; }
  .columns > * {
    flex: 0 0 100%;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }
  .columns > * + * { border-left: 0; }
  .columns :deep(.column-title) { display: none; }
}
</style>
