<script setup lang="ts">
import { VueDraggable, type SortableEvent } from 'vue-draggable-plus'
import type { Label, Person, Status, Task } from '#shared/schemas'

const props = defineProps<{
  status: Status
  tasks: Task[]
  labels: Map<string, Label>
  people: Map<string, Person>
  readonly: boolean
}>()
const emit = defineEmits<{ open: [task: Task] }>()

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
      <span
        class="emoji"
        aria-hidden="true"
      >{{ STATUS_EMOJI[status] }}</span>
      {{ STATUS_NAMES[status] }}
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
        @open="emit('open', task)"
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
        class="input"
        maxlength="200"
        placeholder="＋ Añadir tarea"
        enterkeyhint="done"
      >
    </form>

    <button
      v-if="isDone"
      class="btn btn-ghost more"
      @click="store.toggleAllDone"
    >
      {{ store.showAllDone.value ? `Ver solo los últimos ${DONE_DAYS} días` : 'Ver todas las terminadas' }}
    </button>
  </section>
</template>

<style scoped>
.column {
  --col-bg: var(--column);
  --col-edge: var(--border);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  padding: 0.6rem;
  background: var(--col-bg);
  border-radius: 20px;
  border-top: 5px solid var(--col-edge);
}
.status-TODO { --col-bg: var(--todo-bg); --col-edge: var(--todo-edge); }
.status-IN_PROGRESS { --col-bg: var(--doing-bg); --col-edge: var(--doing-edge); }
.status-DONE { --col-bg: var(--done-bg); --col-edge: var(--done-edge); }
.column-title {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.4rem;
  font-size: 1.05rem;
}
.emoji { font-size: 1.2rem; }
.count {
  margin-left: auto;
  min-width: 1.75rem;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-muted);
}
.cards {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 3.5rem;
  flex: 1;
}
.empty-column {
  margin: -3.5rem 0 0;
  min-height: 3.5rem;
  display: grid;
  place-items: center;
  padding: 0 0.5rem;
  text-align: center;
  color: var(--text-muted);
  font-size: 0.9rem;
  pointer-events: none;
}
.quick-add .input {
  background: color-mix(in srgb, var(--surface) 50%, transparent);
  border: 2px dashed var(--col-edge);
  font-weight: 600;
}
.quick-add .input::placeholder { color: var(--text-muted); }
.quick-add .input:focus { background: var(--surface); border-style: solid; }
.more { font-size: 0.875rem; color: var(--text-muted); }
:deep(.ghost) { opacity: 0.35; border-style: dashed; }
:deep(.chosen) { box-shadow: 0 0 0 3px var(--accent); }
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
