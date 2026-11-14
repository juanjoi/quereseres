<script setup lang="ts">
import { STATUSES, type Label, type Person, type Task } from '#shared/schemas'

const props = defineProps<{
  task: Task
  labels: Map<string, Label>
  people: Map<string, Person>
  readonly: boolean
  first: boolean
  last: boolean
}>()
const emit = defineEmits<{ open: [] }>()

const store = useBoardView()
const coarse = useCoarsePointer()
const menuId = computed(() => `menu-${props.task.id}`)
const menu = ref<HTMLElement>()
const pending = computed(() => props.task.id.startsWith('tmp-'))

const taskLabels = computed(() => props.task.labelIds.map(id => props.labels.get(id)).filter(l => l !== undefined))
const stripe = computed(() => {
  const color = taskLabels.value[0]?.color
  return color ? { '--stripe': `var(--${color}-fg)` } : undefined
})
const taskPeople = computed(() => props.task.personIds.map(id => props.people.get(id)).filter(p => p !== undefined))

function act(action: () => unknown) {
  menu.value?.hidePopover()
  void action()
}
</script>

<template>
  <article
    class="card"
    :class="{ pending, done: task.status === 'DONE', striped: stripe }"
    :style="stripe"
    :data-id="task.id"
  >
    <span
      v-if="coarse && !readonly && !pending"
      class="drag-handle"
      aria-hidden="true"
      title="Arrastrar"
    >
      <svg
        viewBox="0 0 10 16"
        width="10"
        height="16"
      >
        <circle
          cx="2"
          cy="2"
          r="1.6"
        /><circle
          cx="8"
          cy="2"
          r="1.6"
        />
        <circle
          cx="2"
          cy="8"
          r="1.6"
        /><circle
          cx="8"
          cy="8"
          r="1.6"
        />
        <circle
          cx="2"
          cy="14"
          r="1.6"
        /><circle
          cx="8"
          cy="14"
          r="1.6"
        />
      </svg>
    </span>
    <button
      class="card-main"
      :aria-label="`${task.title}. Abrir detalle`"
      @click="emit('open')"
    >
      <span class="title"><span
        v-if="task.status === 'DONE'"
        class="check"
        aria-hidden="true"
      >✓</span>{{ task.title }}</span>
      <span
        v-if="taskLabels.length || taskPeople.length"
        class="meta"
      >
        <span class="labels">
          <LabelChip
            v-for="label in taskLabels"
            :key="label.id"
            :label="label"
          />
        </span>
        <span class="people">
          <PersonAvatar
            v-for="person in taskPeople"
            :key="person.id"
            :person="person"
          />
        </span>
      </span>
    </button>
    <template v-if="!readonly && !pending">
      <button
        class="btn btn-ghost btn-icon card-menu"
        :popovertarget="menuId"
        :aria-label="`Acciones de «${task.title}»`"
      >
        <span aria-hidden="true">⋮</span>
      </button>
      <div
        :id="menuId"
        ref="menu"
        popover
        class="popover"
      >
        <p class="popover-title">
          {{ task.title }}
        </p>
        <template
          v-for="status in STATUSES"
          :key="status"
        >
          <button
            v-if="status !== task.status"
            class="btn btn-ghost"
            @click="act(() => store.moveTask(task.id, status))"
          >
            Mover a {{ STATUS_NAMES[status] }}
          </button>
        </template>
        <template v-if="task.status !== 'DONE'">
          <button
            class="btn btn-ghost"
            :disabled="first"
            @click="act(() => store.shiftTask(task, -1))"
          >
            Subir
          </button>
          <button
            class="btn btn-ghost"
            :disabled="last"
            @click="act(() => store.shiftTask(task, 1))"
          >
            Bajar
          </button>
        </template>
        <button
          class="btn btn-ghost btn-danger"
          @click="act(() => store.deleteTask(task))"
        >
          Eliminar
        </button>
      </div>
    </template>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  display: flex;
  align-items: flex-start;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  animation: pop-in 0.2s ease-out;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.card.pending { opacity: 0.6; }
.card.striped::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 5px;
  background: var(--stripe);
}
@media (hover: hover) {
  .card:hover { transform: translateY(-2px); box-shadow: var(--shadow-lift); }
}
.card.done .title { color: var(--text-muted); }
.check {
  display: inline-grid;
  place-items: center;
  width: 1.2rem;
  height: 1.2rem;
  margin-right: 0.4rem;
  border-radius: 50%;
  background: var(--done-edge);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 800;
  vertical-align: 0.1em;
}
/* Touch screens: the handle owns the gesture, so the browser does not scroll. */
.drag-handle {
  flex: none;
  align-self: center;
  display: grid;
  place-items: center;
  width: var(--tap);
  height: var(--tap);
  margin: 0.4rem 0.4rem 0.4rem calc(0.4rem + 3px);
  border-radius: 12px;
  background: var(--surface-2);
  color: var(--text-muted);
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.drag-handle svg { fill: currentColor; opacity: 0.8; }
.drag-handle:active { background: var(--accent-soft); color: var(--accent); }
.drag-handle + .card-main { padding-left: 0.1rem; align-self: center; }
.card-main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 0.4rem;
  padding: 0.6rem 0.25rem 0.6rem 0.75rem;
  min-height: var(--tap);
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  border-radius: var(--radius);
}
.title { overflow-wrap: anywhere; font-weight: 600; }
.meta { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.labels { display: flex; flex-wrap: wrap; gap: 0.25rem; min-width: 0; }
.people { display: flex; flex: none; }
.people > * + * { margin-left: -0.4rem; }
.card-menu { flex: none; color: var(--text-muted); }
.popover {
  margin: auto;
  padding: 0.5rem;
  min-width: min(18rem, calc(100vw - 2rem));
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 10px 40px rgb(0 0 0 / 0.3);
}
.popover:popover-open { display: grid; gap: 0.25rem; }
.popover::backdrop { background: rgb(15 23 42 / 0.35); }
.popover .btn { justify-content: flex-start; }
.popover-title { margin: 0.25rem 0.75rem 0.5rem; font-weight: 600; overflow-wrap: anywhere; }
</style>
