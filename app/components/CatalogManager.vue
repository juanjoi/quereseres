<script setup lang="ts">
import type { Color } from '#shared/schemas'

type Item = { id: string, name: string, color: Color }

const props = defineProps<{
  /** API collection: `labels` or `people`. */
  resource: 'labels' | 'people'
  maxLength: number
  noun: string
  removeWarning: string
}>()

const toasts = useToasts()
const items = ref<Item[] | null>(null)
const name = ref('')
const color = ref<Color>('blue')
const editing = ref<string | null>(null)
const draft = reactive<{ name: string, color: Color }>({ name: '', color: 'blue' })

async function load() {
  try {
    items.value = await api<Item[]>(`/api/${props.resource}`)
  }
  catch (error) {
    items.value = []
    toasts.show(errorMessage(error))
  }
}

onMounted(load)

async function create() {
  const value = name.value.trim()
  if (!value) return
  try {
    await api(`/api/${props.resource}`, { method: 'POST', body: { name: value, color: color.value } })
    name.value = ''
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}

function edit(item: Item) {
  editing.value = item.id
  draft.name = item.name
  draft.color = item.color
}

async function save(item: Item) {
  try {
    await api(`/api/${props.resource}/${item.id}`, { method: 'PATCH', body: { name: draft.name.trim(), color: draft.color } })
    editing.value = null
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}

async function remove(item: Item) {
  if (!confirm(`¿Eliminar «${item.name}»? ${props.removeWarning}`)) return
  try {
    await api(`/api/${props.resource}/${item.id}`, { method: 'DELETE' })
    await load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
}
</script>

<template>
  <form
    class="new"
    @submit.prevent="create"
  >
    <label class="field">
      <span>Nombre</span>
      <input
        v-model="name"
        class="input"
        :maxlength="maxLength"
        required
      >
    </label>
    <ColorPicker v-model="color" />
    <button class="btn btn-primary">
      Añadir {{ noun }}
    </button>
  </form>

  <p
    v-if="items === null"
    class="empty"
  >
    Cargando…
  </p>
  <p
    v-else-if="items.length === 0"
    class="empty"
  >
    Todavía no hay ninguna.
  </p>
  <ul
    v-else
    class="list"
  >
    <li
      v-for="item in items"
      :key="item.id"
      class="list-item"
    >
      <form
        v-if="editing === item.id"
        class="edit"
        @submit.prevent="save(item)"
      >
        <input
          v-model="draft.name"
          class="input"
          :maxlength="maxLength"
          required
          :aria-label="`Nombre de ${item.name}`"
        >
        <ColorPicker v-model="draft.color" />
        <div class="row">
          <button class="btn btn-primary">
            Guardar
          </button>
          <button
            type="button"
            class="btn"
            @click="editing = null"
          >
            Cancelar
          </button>
        </div>
      </form>
      <template v-else>
        <span class="grow">
          <span
            v-if="resource === 'people'"
            class="person-chip"
          >
            <span
              class="person-avatar"
              :style="colorStyle(item.color)"
              aria-hidden="true"
            >{{ initials(item.name) }}</span>
            {{ item.name }}
          </span>
          <span
            v-else
            class="chip"
            :style="colorStyle(item.color)"
          >{{ item.name }}</span>
        </span>
        <button
          class="btn"
          @click="edit(item)"
        >
          Editar
        </button>
        <button
          class="btn btn-danger"
          @click="remove(item)"
        >
          Eliminar
        </button>
      </template>
    </li>
  </ul>
</template>

<style scoped>
.new, .edit { display: grid; gap: 0.75rem; width: 100%; }
.new { padding: 1rem; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); }
.new .btn { justify-self: start; }
.row { display: flex; gap: 0.5rem; }
.chip, .person-chip { font-size: 0.95rem; }
</style>
