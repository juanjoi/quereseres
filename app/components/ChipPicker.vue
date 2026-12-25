<script setup lang="ts">
import { COLORS, LIMITS, type Color } from '#shared/schemas'

type Item = { id: string, name: string, color: Color }

const props = defineProps<{
  /** Unique id for the dropdown. */
  id: string
  kind: 'label' | 'person'
  items: Item[]
  selected: string[]
  /** What the button does, for screen readers and the tooltip. */
  title: string
}>()
const emit = defineEmits<{ toggle: [id: string] }>()

/*
 * Labels and people are managed here, with no page of their own (RF-32,
 * RF-41): a row per item to tick it, with a pencil to change its name and
 * colour or delete it, and a last row to create a new one with its colour.
 */
const store = useBoardView()
const confirm = useConfirm()

const resource = computed(() => (props.kind === 'label' ? 'labels' : 'people'))
const maxLength = computed(() => (props.kind === 'label' ? LIMITS.labelName : LIMITS.personName))

const trigger = ref<HTMLButtonElement>()
const dropdown = ref<HTMLElement>()
/** Inside a v-for the ref is a list, with only one field open at a time. */
const nameInput = ref<HTMLInputElement | HTMLInputElement[]>()
const open = ref(false)
const busy = ref(false)

/** What is being typed: a new item, or the one being edited (its id). */
const editing = ref<'new' | string | null>(null)
const draft = reactive<{ name: string, color: Color }>({ name: '', color: 'blue' })

/** The colour used the least, so new items stand apart from the rest. */
function leastUsedColor(): Color {
  const counts = new Map<Color, number>(COLORS.map(color => [color, 0]))
  for (const item of props.items) counts.set(item.color, (counts.get(item.color) ?? 0) + 1)
  return COLORS.reduce((best, color) => (counts.get(color)! < counts.get(best)! ? color : best))
}

/** Places the dropdown under its button, or above it if there is no room. */
function place() {
  const button = trigger.value
  const panel = dropdown.value
  if (!button || !panel) return
  const rect = button.getBoundingClientRect()
  const width = panel.offsetWidth
  const height = panel.offsetHeight
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)
  let top = rect.bottom + 6
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6)
  panel.style.left = `${left}px`
  panel.style.top = `${top}px`
}

function onToggle(event: Event) {
  open.value = (event as ToggleEvent).newState === 'open'
  if (open.value) {
    editing.value = null
    void nextTick(place)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
  }
  else {
    window.removeEventListener('scroll', place, true)
    window.removeEventListener('resize', place)
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
})

async function startEditing(item: Item | null) {
  editing.value = item?.id ?? 'new'
  draft.name = item?.name ?? ''
  draft.color = item?.color ?? leastUsedColor()
  await nextTick()
  place()
  const input = Array.isArray(nameInput.value) ? nameInput.value[0] : nameInput.value
  input?.focus()
  input?.select()
}

function stopEditing() {
  editing.value = null
  void nextTick(place)
}

async function save() {
  const name = draft.name.trim().slice(0, maxLength.value)
  if (!name || busy.value) return
  busy.value = true
  try {
    if (editing.value === 'new') {
      // Typing the name of one that exists ticks it instead of creating it again.
      const existing = props.items.find(item => item.name.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0)
      if (existing) {
        if (!props.selected.includes(existing.id)) emit('toggle', existing.id)
      }
      else {
        const created = await store.createCatalogItem(resource.value, { name, color: draft.color })
        if (!created) return
        emit('toggle', created.id)
      }
      stopEditing()
    }
    else if (editing.value && await store.updateCatalogItem(resource.value, editing.value, { name, color: draft.color })) {
      stopEditing()
    }
  }
  finally {
    busy.value = false
  }
}

async function remove(item: Item) {
  // The confirmation is a window of its own: the dropdown closes first.
  dropdown.value?.hidePopover()
  const ok = await confirm.ask({
    title: `¿Eliminar «${item.name}»?`,
    text: props.kind === 'label'
      ? 'Se quitará de todas las tareas.'
      : 'Se quitará de sus tareas; su nombre seguirá en el historial.',
    action: 'Eliminar',
    danger: true,
  })
  if (ok) await store.deleteCatalogItem(resource.value, item.id)
}
</script>

<template>
  <button
    ref="trigger"
    type="button"
    class="add no-drag"
    :class="kind"
    :popovertarget="id"
    :aria-label="title"
    :aria-expanded="open"
    :title="title"
  >
    <span aria-hidden="true">＋</span>
  </button>
  <div
    :id="id"
    ref="dropdown"
    popover
    class="picker no-drag"
    @toggle="onToggle"
  >
    <p class="section">
      {{ kind === 'label' ? 'Etiquetas' : 'Personas' }}
    </p>

    <div class="rows">
      <template
        v-for="item in items"
        :key="item.id"
      >
        <form
          v-if="editing === item.id"
          class="editor"
          @submit.prevent="save"
          @keydown.esc.stop.prevent="stopEditing"
        >
          <input
            ref="nameInput"
            v-model="draft.name"
            class="input"
            :maxlength="maxLength"
            :aria-label="`Nombre de ${item.name}`"
            enterkeyhint="done"
          >
          <ColorPicker
            v-model="draft.color"
            compact
          />
          <div class="editor-buttons">
            <button
              type="button"
              class="btn btn-ghost btn-danger"
              @click="remove(item)"
            >
              Eliminar
            </button>
            <span class="grow" />
            <button
              type="button"
              class="btn btn-ghost"
              @click="stopEditing"
            >
              Cancelar
            </button>
            <button
              class="btn btn-primary"
              :disabled="!draft.name.trim() || busy"
            >
              Guardar
            </button>
          </div>
        </form>
        <div
          v-else
          class="row"
        >
          <button
            type="button"
            class="option"
            role="checkbox"
            :aria-checked="selected.includes(item.id)"
            @click="emit('toggle', item.id)"
          >
            <span
              class="box"
              aria-hidden="true"
            ><svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
            ><path
              d="M5 12.5l4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg></span>
            <span
              v-if="kind === 'label'"
              class="chip"
              :style="colorStyle(item.color)"
            >{{ item.name }}</span>
            <template v-else>
              <span
                class="person-avatar"
                :style="colorStyle(item.color)"
                aria-hidden="true"
              >{{ initials(item.name) }}</span>
              <span class="person-name">{{ item.name }}</span>
            </template>
          </button>
          <button
            type="button"
            class="edit"
            :aria-label="`Cambiar ${item.name}`"
            title="Cambiar el nombre o el color"
            @click="startEditing(item)"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              aria-hidden="true"
            ><path
              d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg>
          </button>
        </div>
      </template>
    </div>

    <form
      v-if="editing === 'new'"
      class="editor"
      @submit.prevent="save"
      @keydown.esc.stop.prevent="stopEditing"
    >
      <input
        ref="nameInput"
        v-model="draft.name"
        class="input"
        :maxlength="maxLength"
        :placeholder="kind === 'label' ? 'Nombre de la etiqueta' : 'Nombre de la persona'"
        :aria-label="kind === 'label' ? 'Nombre de la etiqueta nueva' : 'Nombre de la persona nueva'"
        enterkeyhint="done"
      >
      <ColorPicker
        v-model="draft.color"
        compact
      />
      <div class="editor-buttons">
        <span class="grow" />
        <button
          type="button"
          class="btn btn-ghost"
          @click="stopEditing"
        >
          Cancelar
        </button>
        <button
          class="btn btn-primary"
          :disabled="!draft.name.trim() || busy"
        >
          Añadir
        </button>
      </div>
    </form>
    <button
      v-else
      type="button"
      class="new"
      @click="startEditing(null)"
    >
      <span aria-hidden="true">+</span> {{ kind === 'label' ? 'Nueva etiqueta' : 'Nueva persona' }}
    </button>
  </div>
</template>

<style scoped>
/* The ＋ takes the shape of what it adds: a tag for labels, a circle for people. */
.add {
  flex: none;
  display: inline-grid;
  place-items: center;
  height: 1.6rem;
  min-width: 1.6rem;
  padding: 0;
  border: 2px dashed var(--border);
  background: transparent;
  color: var(--text-muted);
  font-size: 0.85rem;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
}
.add.label { border-radius: 6px; }
.add.person { border-radius: 50%; }
.add:hover,
.add:focus-visible,
.add[aria-expanded="true"] { opacity: 1; color: var(--accent); border-color: var(--accent); }
.add:active { transform: scale(0.92); }
:global(.card:hover) .add { opacity: 1; }
@media (pointer: coarse) {
  .add { height: 2rem; min-width: 2rem; opacity: 0.8; }
}

/* Rows from edge to edge, square like everything else. */
.picker {
  position: fixed;
  inset: auto;
  margin: 0;
  width: min(19rem, calc(100vw - 1rem));
  max-height: min(80dvh, 34rem);
  padding: 0;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-bottom: 0;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.18);
}
.picker:popover-open { display: block; animation: pop-in 0.15s ease-out; }
.section {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  margin: 0;
  padding: 0 1rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-muted);
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.row {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--border);
}
.option {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 3.25rem;
  padding: 0 0.5rem 0 1rem;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}
.option:active { background: var(--surface-2); }
.option .chip { font-size: 0.9rem; }
.person-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.box {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 2.5px solid var(--border-strong);
  border-radius: 50%;
  color: transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.option[aria-checked="true"] .box { background: var(--accent); border-color: var(--accent); color: var(--accent-text); }
/* The pencil is a cell on the right of the row. */
.edit {
  flex: none;
  display: grid;
  place-items: center;
  width: 3rem;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--border);
  background: none;
  color: var(--text-muted);
  cursor: pointer;
}
.edit:hover,
.edit:active { background: var(--surface-2); color: var(--text); }

.editor {
  display: grid;
  gap: 0.6rem;
  padding: 0.75rem;
  border-bottom: 1px solid var(--border);
  background: var(--accent-soft);
}
.editor .input { min-height: 40px; }
.editor-buttons { display: flex; align-items: center; gap: 0.25rem; }
.editor-buttons .btn { min-height: 40px; padding: 0 0.7rem; }
.grow { flex: 1; }

.new {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0 1rem;
  border: 0;
  border-bottom: 1px solid var(--border);
  background: none;
  color: var(--accent-strong);
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}
.new span { color: var(--accent); font-size: 1.2rem; font-weight: 800; }
.new:active { background: var(--surface-2); }
</style>
