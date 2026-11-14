<script setup lang="ts">
import { LIMITS, type Color } from '#shared/schemas'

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
const emit = defineEmits<{ toggle: [id: string], create: [name: string] }>()

const trigger = ref<HTMLButtonElement>()
const dropdown = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const newName = ref('')
const open = ref(false)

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
    newName.value = ''
    void nextTick(() => {
      place()
      if (props.kind === 'label') input.value?.focus()
    })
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

function create() {
  const name = newName.value.trim().slice(0, LIMITS.labelName)
  newName.value = ''
  if (!name) return
  const existing = props.items.find(item => item.name.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0)
  if (existing) {
    if (!props.selected.includes(existing.id)) emit('toggle', existing.id)
  }
  else {
    emit('create', name)
  }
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
    <p class="picker-title">
      {{ kind === 'label' ? 'Etiquetas' : 'Personas' }}
    </p>
    <div
      v-if="items.length"
      class="options"
    >
      <template v-if="kind === 'label'">
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="chip"
          :style="colorStyle(item.color)"
          :aria-pressed="selected.includes(item.id)"
          @click="emit('toggle', item.id)"
        >
          {{ item.name }}
        </button>
      </template>
      <template v-else>
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="person-chip"
          :aria-pressed="selected.includes(item.id)"
          @click="emit('toggle', item.id)"
        >
          <span
            class="person-avatar"
            :style="colorStyle(item.color)"
            aria-hidden="true"
          >{{ initials(item.name) }}</span>
          {{ item.name }}
        </button>
      </template>
    </div>
    <p
      v-else-if="kind === 'person'"
      class="muted empty-note"
    >
      No hay personas. Se añaden desde <NuxtLink to="/people">Personas</NuxtLink>.
    </p>
    <form
      v-if="kind === 'label'"
      class="create"
      @submit.prevent="create"
    >
      <input
        ref="input"
        v-model="newName"
        class="input"
        :maxlength="LIMITS.labelName"
        placeholder="Nueva etiqueta"
        aria-label="Nueva etiqueta"
        enterkeyhint="done"
      >
    </form>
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

.picker {
  position: fixed;
  inset: auto;
  margin: 0;
  width: min(18rem, calc(100vw - 1rem));
  padding: 0.6rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 12px 36px rgb(0 0 0 / 0.22);
}
.picker:popover-open { display: grid; gap: 0.5rem; animation: pop-in 0.15s ease-out; }
.picker-title { margin: 0 0.15rem; font-size: 0.8rem; font-weight: 700; color: var(--text-muted); }
.options { display: flex; flex-wrap: wrap; gap: 0.35rem; max-height: 14rem; overflow-y: auto; padding: 2px; }
.empty-note { margin: 0 0.15rem; }
.create .input { min-height: 40px; }
</style>
