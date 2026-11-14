<script setup lang="ts">
import { LIMITS, type Label, type Person, type Task, type TaskEvent, type TaskUpdate } from '#shared/schemas'

const props = defineProps<{
  labels: Label[]
  people: Person[]
  readonly: boolean
}>()

const store = useBoardView()
const toasts = useToasts()

const dialog = ref<HTMLDialogElement>()
const task = ref<Task | null>(null)
const title = ref('')
const labelIds = ref<string[]>([])
const newLabels = ref<string[]>([])
const labelInput = ref('')
const personIds = ref<string[]>([])
const events = ref<TaskEvent[] | null>(null)
const saving = ref(false)

async function open(value: Task) {
  task.value = value
  title.value = value.title
  labelIds.value = [...value.labelIds]
  newLabels.value = []
  labelInput.value = ''
  personIds.value = [...value.personIds]
  events.value = null
  dialog.value?.showModal()
  try {
    events.value = await api<TaskEvent[]>(`/api/tasks/${value.id}/events`)
  }
  catch {
    events.value = []
  }
}

function close() {
  dialog.value?.close()
}

function toggle(list: string[], id: string) {
  const index = list.indexOf(id)
  if (index === -1) list.push(id)
  else list.splice(index, 1)
}

function addLabel() {
  const name = labelInput.value.trim().slice(0, LIMITS.labelName)
  labelInput.value = ''
  if (!name) return
  const existing = props.labels.find(l => l.name.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0)
  if (existing) {
    if (!labelIds.value.includes(existing.id)) labelIds.value.push(existing.id)
  }
  else if (!newLabels.value.some(n => n.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0)) {
    newLabels.value.push(name)
  }
}

async function save() {
  if (!task.value || props.readonly) return
  addLabel()
  const patch: TaskUpdate = {}
  const trimmed = title.value.trim()
  if (!trimmed) {
    toasts.show('El título es obligatorio.')
    return
  }
  if (trimmed !== task.value.title) patch.title = trimmed
  if (newLabels.value.length || !sameSet(labelIds.value, task.value.labelIds)) {
    patch.labelIds = labelIds.value
    patch.labelNames = newLabels.value
  }
  if (!sameSet(personIds.value, task.value.personIds)) patch.personIds = personIds.value
  if (Object.keys(patch).length === 0) {
    close()
    return
  }
  saving.value = true
  const updated = await store.updateTask(task.value, patch)
  saving.value = false
  if (updated) close()
}

async function remove() {
  if (!task.value) return
  const current = task.value
  close()
  await store.deleteTask(current)
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every(id => b.includes(id))
}

function describe(event: TaskEvent): string {
  switch (event.type) {
    case 'created': return 'Creada'
    case 'moved': return `Movida de ${STATUS_NAMES[event.from!]} a ${STATUS_NAMES[event.to!]}`
    case 'deleted': return 'Enviada a la papelera'
    case 'restored': return 'Restaurada'
    case 'edited': {
      const parts: string[] = []
      const c = event.changes ?? {}
      if (c.title) parts.push(`título «${c.title.from}» → «${c.title.to}»`)
      if (c.labels) parts.push(`etiquetas: ${list(c.labels.from)} → ${list(c.labels.to)}`)
      if (c.people) parts.push(`personas: ${list(c.people.from)} → ${list(c.people.to)}`)
      return `Editada: ${parts.join('; ')}`
    }
  }
  return event.type
}

function list(names: string[]) {
  return names.length ? names.join(', ') : 'ninguna'
}

defineExpose({ open })
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="task-dialog-title"
    @click.self="close"
  >
    <form
      v-if="task"
      class="body"
      @submit.prevent="save"
    >
      <header class="head">
        <h2 id="task-dialog-title">
          {{ readonly ? 'Tarea' : 'Editar tarea' }}
        </h2>
        <button
          type="button"
          class="btn btn-ghost btn-icon"
          aria-label="Cerrar"
          @click="close"
        >
          ✕
        </button>
      </header>

      <label class="field">
        <span>Título</span>
        <textarea
          v-model="title"
          class="input title"
          :maxlength="LIMITS.taskTitle"
          rows="2"
          required
          :disabled="readonly"
          @keydown.enter.exact.prevent="save"
        />
      </label>

      <fieldset class="field">
        <legend>Etiquetas</legend>
        <div class="chips">
          <button
            v-for="label in labels"
            :key="label.id"
            type="button"
            class="chip"
            :style="colorStyle(label.color)"
            :aria-pressed="labelIds.includes(label.id)"
            :disabled="readonly"
            @click="toggle(labelIds, label.id)"
          >
            {{ label.name }}
          </button>
          <span
            v-for="name in newLabels"
            :key="name"
            class="chip"
          >{{ name }} (nueva)</span>
        </div>
        <input
          v-if="!readonly"
          v-model="labelInput"
          class="input"
          :maxlength="LIMITS.labelName"
          placeholder="Nueva etiqueta y pulsa Intro"
          aria-label="Nueva etiqueta"
          enterkeyhint="enter"
          @keydown.enter.prevent="addLabel"
        >
      </fieldset>

      <fieldset class="field">
        <legend>Personas</legend>
        <div
          v-if="people.length"
          class="chips"
        >
          <button
            v-for="person in people"
            :key="person.id"
            type="button"
            class="person-chip"
            :aria-pressed="personIds.includes(person.id)"
            :disabled="readonly"
            @click="toggle(personIds, person.id)"
          >
            <span
              class="person-avatar"
              :style="colorStyle(person.color)"
              aria-hidden="true"
            >{{ initials(person.name) }}</span>
            {{ person.name }}
          </button>
        </div>
        <p
          v-else
          class="muted"
        >
          No hay personas. Se añaden desde <NuxtLink to="/people">Personas</NuxtLink>.
        </p>
      </fieldset>

      <section class="history">
        <h3>Historial</h3>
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
            <span>{{ describe(event) }}</span>
            <time
              class="muted"
              :datetime="event.occurredAt"
            >{{ formatDateTime(event.occurredAt) }}</time>
          </li>
        </ol>
      </section>

      <footer
        v-if="!readonly"
        class="actions"
      >
        <button
          type="button"
          class="btn btn-danger"
          @click="remove"
        >
          Eliminar
        </button>
        <span class="spacer" />
        <button
          type="button"
          class="btn"
          @click="close"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="saving"
        >
          Guardar
        </button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.body { display: grid; gap: 1rem; padding: 1rem; }
.head { display: flex; align-items: center; justify-content: space-between; }
.head h2 { font-size: 1.15rem; }
.title { padding: 0.6rem 0.75rem; resize: vertical; min-height: 4rem; }
fieldset { border: 0; margin: 0; padding: 0; }
legend { font-size: 0.875rem; color: var(--text-muted); margin-bottom: 0.3rem; padding: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.4rem; }
.history h3 { font-size: 0.95rem; margin-bottom: 0.4rem; }
.history ol { margin: 0; padding-left: 1.25rem; display: grid; gap: 0.3rem; font-size: 0.9rem; }
.history li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 0.75rem; }
.actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.spacer { flex: 1; }
</style>
