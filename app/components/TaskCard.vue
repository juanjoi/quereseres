<script setup lang="ts">
import { LIMITS, STATUSES, type Label, type Person, type Task, type TaskEvent } from '#shared/schemas'

const props = defineProps<{
  task: Task
  labels: Map<string, Label>
  people: Map<string, Person>
  readonly: boolean
  first: boolean
  last: boolean
}>()

const store = useBoardView()
const coarse = useCoarsePointer()
const toasts = useToasts()
const menuId = computed(() => `menu-${props.task.id}`)
const menu = ref<HTMLElement>()
const pending = computed(() => props.task.id.startsWith('tmp-'))
const editable = computed(() => !props.readonly && !pending.value)

const taskLabels = computed(() => props.task.labelIds.map(id => props.labels.get(id)).filter(l => l !== undefined))
const taskPeople = computed(() => props.task.personIds.map(id => props.people.get(id)).filter(p => p !== undefined))
const allLabels = computed(() => [...props.labels.values()])
const allPeople = computed(() => [...props.people.values()])
const stripe = computed(() => {
  const color = taskLabels.value[0]?.color
  return color ? { '--stripe': `var(--${color}-fg)` } : undefined
})

function act(action: () => unknown) {
  menu.value?.hidePopover()
  void action()
}

// Title, edited in place (RF-12)
const editing = ref(false)
const draft = ref('')
const titleInput = ref<HTMLTextAreaElement>()

async function startEditing() {
  if (!editable.value) return
  draft.value = props.task.title
  editing.value = true
  await nextTick()
  fitTitle()
  titleInput.value?.focus()
  titleInput.value?.select()
}

function fitTitle() {
  const el = titleInput.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function saveTitle() {
  if (!editing.value) return
  editing.value = false
  const value = draft.value.replace(/\s+/g, ' ').trim()
  if (!value) {
    toasts.show('El título no puede quedar vacío.')
    return
  }
  if (value !== props.task.title) void store.updateTask(props.task.id, { title: value })
}

function cancelTitle() {
  editing.value = false
}

// Labels and people, toggled from their ＋ dropdowns
function toggled(list: string[], id: string) {
  return list.includes(id) ? list.filter(other => other !== id) : [...list, id]
}

function toggleLabel(id: string) {
  void store.updateTask(props.task.id, { labelIds: toggled(props.task.labelIds, id) })
}

function createLabel(name: string) {
  void store.updateTask(props.task.id, { labelNames: [name] })
}

function togglePerson(id: string) {
  void store.updateTask(props.task.id, { personIds: toggled(props.task.personIds, id) })
}

// History (RF-23), unfolded inside the card
const events = ref<TaskEvent[] | null>(null)
const showHistory = ref(false)

async function toggleHistory() {
  showHistory.value = !showHistory.value
  if (!showHistory.value) return
  events.value = null
  try {
    events.value = await api<TaskEvent[]>(`/api/tasks/${props.task.id}/events`)
  }
  catch (error) {
    showHistory.value = false
    toasts.show(errorMessage(error))
  }
}
</script>

<template>
  <article
    class="card"
    :class="{ pending, done: task.status === 'DONE', striped: stripe, editing }"
    :style="stripe"
    :data-id="task.id"
  >
    <span
      v-if="coarse && editable"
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

    <div class="body">
      <textarea
        v-if="editing"
        ref="titleInput"
        v-model="draft"
        class="title-input no-drag"
        rows="1"
        :maxlength="LIMITS.taskTitle"
        aria-label="Título de la tarea"
        enterkeyhint="done"
        @input="fitTitle"
        @keydown.enter.prevent="saveTitle"
        @keydown.esc.prevent="cancelTitle"
        @blur="saveTitle"
      />
      <button
        v-else
        type="button"
        class="title"
        :disabled="!editable"
        :title="editable ? 'Cambiar el título' : undefined"
        @click="startEditing"
      >
        <span
          v-if="task.status === 'DONE'"
          class="check"
          aria-hidden="true"
        >✓</span>{{ task.title }}
      </button>

      <div
        v-if="editable || taskLabels.length || taskPeople.length"
        class="meta"
      >
        <div
          class="labels"
          role="group"
          aria-label="Etiquetas"
        >
          <LabelChip
            v-for="label in taskLabels"
            :key="label.id"
            :label="label"
          />
          <ChipPicker
            v-if="editable"
            :id="`labels-${task.id}`"
            kind="label"
            :items="allLabels"
            :selected="task.labelIds"
            :title="`Etiquetas de «${task.title}»`"
            @toggle="toggleLabel"
            @create="createLabel"
          />
        </div>
        <div
          class="people"
          role="group"
          aria-label="Personas"
        >
          <span class="avatars">
            <PersonAvatar
              v-for="person in taskPeople"
              :key="person.id"
              :person="person"
            />
          </span>
          <ChipPicker
            v-if="editable"
            :id="`people-${task.id}`"
            kind="person"
            :items="allPeople"
            :selected="task.personIds"
            :title="`Personas de «${task.title}»`"
            @toggle="togglePerson"
          />
        </div>
      </div>

      <section
        v-if="showHistory"
        class="history"
        aria-label="Historial"
      >
        <p
          v-if="events === null"
          class="muted"
        >
          Cargando…
        </p>
        <ol v-else>
          <li
            v-for="event in events"
            :key="event.id"
          >
            <span>{{ describeEvent(event) }}</span>
            <time
              class="muted"
              :datetime="event.occurredAt"
            >{{ formatDateTime(event.occurredAt) }}</time>
          </li>
        </ol>
      </section>
    </div>

    <template v-if="!pending">
      <button
        class="btn btn-ghost btn-icon card-menu no-drag"
        :popovertarget="menuId"
        :aria-label="`Acciones de «${task.title}»`"
      >
        <span aria-hidden="true">⋮</span>
      </button>
      <div
        :id="menuId"
        ref="menu"
        popover
        class="popover no-drag"
      >
        <p class="popover-title">
          {{ task.title }}
        </p>
        <template v-if="!readonly">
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
        </template>
        <button
          class="btn btn-ghost"
          @click="act(toggleHistory)"
        >
          {{ showHistory ? 'Ocultar historial' : 'Ver historial' }}
        </button>
        <button
          v-if="!readonly"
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
.drag-handle + .body { padding-left: 0.1rem; }
.body {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 0.45rem;
  padding: 0.55rem 0.1rem 0.55rem 0.75rem;
}
.title {
  display: block;
  width: 100%;
  min-height: 1.75rem;
  padding: 0.1rem 0.25rem;
  margin: -0.1rem -0.25rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-weight: 600;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: text;
}
.title:not(:disabled):hover { background: var(--surface-2); }
.title:disabled { cursor: default; }
.title-input {
  display: block;
  width: calc(100% + 0.5rem);
  margin: -0.15rem -0.25rem;
  padding: 0.1rem 0.25rem;
  border: 2px solid var(--accent);
  border-radius: 8px;
  background: var(--surface);
  font-weight: 600;
  line-height: 1.4;
  resize: none;
  overflow: hidden;
  user-select: text;
  -webkit-user-select: text;
}
.card.editing { box-shadow: 0 0 0 2px var(--accent-soft), var(--shadow); }
.card.done .title { color: var(--text-muted); }
.meta { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.labels { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; min-width: 0; }
.people { display: flex; align-items: center; gap: 0.3rem; flex: none; }
.avatars { display: flex; }
.avatars > * + * { margin-left: -0.4rem; }
.history { font-size: 0.8rem; border-top: 1px dashed var(--border); padding-top: 0.4rem; }
.history ol { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; }
.history li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 0.5rem; }
.history p { margin: 0; }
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
