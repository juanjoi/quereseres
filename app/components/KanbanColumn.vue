<script setup lang="ts">
import { VueDraggable, type SortableEvent } from 'vue-draggable-plus'
import { LIMITS, type Label, type Person, type Status, type Task } from '#shared/schemas'

const props = defineProps<{
  status: Status
  tasks: Task[]
  labels: Map<string, Label>
  people: Map<string, Person>
  readonly: boolean
}>()

const store = useBoardView()
const coarse = useCoarsePointer()

// Local copy for the drag library; the store stays the source of truth.
const list = ref<Task[]>([])
watch(() => props.tasks, (tasks) => {
  list.value = [...tasks]
}, { immediate: true })

const isDone = computed(() => props.status === 'DONE')

function onDrop(event: SortableEvent) {
  const id = (event.item as HTMLElement).dataset.id
  if (!id || event.newIndex === undefined) return
  if (isDone.value) {
    void store.moveTask(id, props.status)
    return
  }
  const others = props.tasks.filter(task => task.id !== id)
  const before = others[event.newIndex]
  const after = others[event.newIndex - 1]
  void store.moveTask(id, props.status, before ? { beforeId: before.id } : after ? { afterId: after.id } : {})
}

const newTitle = ref('')

async function quickAdd() {
  const title = newTitle.value.trim()
  if (!title) return
  newTitle.value = ''
  await store.createTask(title)
}
</script>

<template>
  <section
    class="column"
    :class="`status-${status}`"
    :aria-labelledby="`column-${status}`"
  >
    <h2
      :id="`column-${status}`"
      class="column-title"
    >
      <span class="column-name">{{ STATUS_NAMES[status] }}</span>
      <span class="count">{{ tasks.length }}</span>
    </h2>

    <VueDraggable
      :key="coarse ? 'touch' : 'mouse'"
      v-model="list"
      class="cards"
      tag="div"
      :data-status="status"
      group="tasks"
      :disabled="readonly"
      :sort="!isDone"
      :animation="150"
      :handle="coarse ? '.drag-handle' : undefined"
      :delay="coarse ? 0 : 250"
      :delay-on-touch-only="true"
      filter=".no-drag"
      :prevent-on-filter="false"
      :touch-start-threshold="6"
      :force-fallback="true"
      :fallback-tolerance="4"
      :scroll-sensitivity="80"
      :bubble-scroll="true"
      ghost-class="ghost"
      chosen-class="chosen"
      drag-class="drag"
      @start="store.dragging.value = true"
      @end="store.dragging.value = false"
      @add="onDrop"
      @update="onDrop"
    >
      <TaskCard
        v-for="(task, index) in list"
        :key="task.id"
        :task="task"
        :labels="labels"
        :people="people"
        :readonly="readonly"
        :first="index === 0"
        :last="index === list.length - 1"
      />
    </VueDraggable>

    <p
      v-if="!tasks.length"
      class="empty-column"
    >
      {{ EMPTY_COLUMN[status] }}
    </p>

    <form
      v-if="status === 'TODO' && !readonly"
      class="quick-add"
      @submit.prevent="quickAdd"
    >
      <label
        class="visually-hidden"
        for="quick-add"
      >Tarea nueva</label>
      <input
        id="quick-add"
        v-model="newTitle"
        class="quick-input"
        :maxlength="LIMITS.taskTitle"
        placeholder="Añadir tarea"
        autocomplete="off"
        enterkeyhint="done"
      >
      <button
        type="submit"
        class="quick-button"
        aria-label="Añadir la tarea"
        :disabled="!newTitle.trim()"
        @pointerdown.prevent
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          aria-hidden="true"
        ><path
          d="M12 5v14M5 12h14"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
        /></svg>
      </button>
    </form>

    <button
      v-if="isDone"
      type="button"
      class="more"
      @click="store.toggleAllDone"
    >
      {{ store.showAllDone.value ? `Ver solo los últimos ${DONE_DAYS} días` : 'Ver todas las terminadas' }}
    </button>
  </section>
</template>

<style scoped>
/*
 * A column is a stack of rows from edge to edge, as in the shopping list:
 * it opens with a row in its own tint, with the name in small capitals and
 * the count in a circle, and the cards follow, split by a line.
 */
.column {
  --col-bg: var(--surface-2);
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--bg);
}
.status-TODO { --col-bg: var(--todo-bg); }
.status-IN_PROGRESS { --col-bg: var(--doing-bg); }
.status-DONE { --col-bg: var(--done-bg); }
.column-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3.25rem;
  margin: 0;
  padding: 0 1rem;
  border-bottom: 1px solid var(--border);
  background: var(--col-bg);
  color: var(--text-muted);
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.count {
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
.cards {
  display: flex;
  flex-direction: column;
  min-height: 3.5rem;
}
.empty-column {
  margin: -3.5rem 0 0;
  min-height: 3.5rem;
  display: grid;
  place-items: center;
  padding: 0 1rem;
  border-bottom: 1px solid var(--border);
  text-align: center;
  color: var(--text-muted);
  font-size: 0.9rem;
  pointer-events: none;
}

/* Adding: the name and a purple + as one more row of cells. */
.quick-add {
  display: flex;
  height: 3.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.quick-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 1rem;
  border: 0;
  border-radius: 0;
  background: none;
  font-size: 1.05rem;
}
.quick-input::placeholder { color: var(--text-muted); }
/* The outline goes inside, as there is no room around the cell. */
.quick-input:focus-visible { outline-offset: -3px; }
.quick-button {
  flex: none;
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: var(--brand);
  color: #fff;
  cursor: pointer;
}
.quick-button:hover { filter: brightness(1.06); }
.quick-button:active:not(:disabled) { filter: brightness(0.9); }
.quick-button:disabled { opacity: 0.45; filter: none; cursor: default; }

.more {
  min-height: 3.25rem;
  padding: 0 1rem;
  border: 0;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.more:active { background: var(--border); }

/* Dragging: a faded gap where it will land, and the copy under the finger. */
:deep(.ghost) { opacity: 0.35; }
:deep(.chosen) { box-shadow: inset 0 0 0 2px var(--accent); }
/*
 * The copy that follows the pointer is positioned with an inline transform on
 * every move: nothing else may transform, transition or animate it, or it
 * drifts away from the finger.
 */
:deep(.drag),
:deep(.sortable-fallback) {
  transition: none !important;
  animation: none !important;
  box-shadow: var(--shadow-lift), 0 0 0 2px var(--accent);
  opacity: 1 !important;
}
</style>
