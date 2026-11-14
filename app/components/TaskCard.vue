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

// Keyboard alternative to dragging (RF-16): Alt + arrows move the card
// to the next column or one place up or down, and keep the focus on it.
async function onKeydown(event: KeyboardEvent) {
  if (!editable.value || !event.altKey || editing.value) return
  const task = props.task
  const index = STATUSES.indexOf(task.status)
  let action: (() => Promise<unknown>) | undefined
  if (event.key === 'ArrowLeft' && index > 0) action = () => store.moveTask(task.id, STATUSES[index - 1]!)
  else if (event.key === 'ArrowRight' && index < STATUSES.length - 1) action = () => store.moveTask(task.id, STATUSES[index + 1]!)
  else if (event.key === 'ArrowUp' && task.status !== 'DONE' && !props.first) action = () => store.shiftTask(task, -1)
  else if (event.key === 'ArrowDown' && task.status !== 'DONE' && !props.last) action = () => store.shiftTask(task, 1)
  if (!action) return
  event.preventDefault()
  const promise = action()
  await nextTick()
  document.querySelector<HTMLElement>(`.card[data-id="${task.id}"] .title`)?.focus()
  await promise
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
    @keydown="onKeydown"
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
        :aria-keyshortcuts="editable ? 'Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown' : undefined"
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

    <div
      v-if="!pending"
      class="actions no-drag"
    >
      <button
        type="button"
        class="action"
        :aria-pressed="showHistory"
        :aria-label="`Historial de «${task.title}»`"
        :title="showHistory ? 'Ocultar historial' : 'Ver historial'"
        @click="toggleHistory"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
        >
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
      </button>
      <button
        v-if="!readonly"
        type="button"
        class="action danger"
        :aria-label="`Eliminar «${task.title}»`"
        title="Eliminar"
        @click="store.deleteTask(task)"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
        >
          <path d="M4 7h16" />
          <path d="M10 11v6M14 11v6" />
          <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
          <path d="M9 7V4h6v3" />
        </svg>
      </button>
    </div>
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
.actions {
  flex: none;
  display: flex;
  gap: 0.1rem;
  padding: 0.35rem 0.35rem 0 0;
}
.action {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  opacity: 0.55;
  transition: opacity 0.15s ease, color 0.15s ease, background 0.15s ease, transform 0.12s ease;
}
.action svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.card:hover .action,
.card:focus-within .action,
.action[aria-pressed="true"] { opacity: 1; }
.action:hover,
.action:focus-visible,
.action[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); }
.action.danger:hover,
.action.danger:focus-visible { background: var(--red-bg); color: var(--red-fg); }
.action:active { transform: scale(0.9); }
@media (pointer: coarse) {
  .action { width: 2.5rem; height: 2.5rem; opacity: 0.8; }
}
</style>
