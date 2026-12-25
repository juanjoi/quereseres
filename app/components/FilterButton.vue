<script setup lang="ts">
/**
 * Filters (RF-33, RF-42) under a button: a cell with a funnel, next to the
 * column heads, that opens a list hanging from it with a row per label and
 * per person, each one with a circle to tick, as in the shopping list. With
 * any filter on, the cell turns purple and shows how many there are.
 */
const store = useBoardView()

const open = ref(false)
const root = ref<HTMLElement>()

const count = computed(() => store.filters.labelIds.length + store.filters.personIds.length)

function toggle(list: string[], value: string) {
  const index = list.indexOf(value)
  if (index === -1) list.push(value)
  else list.splice(index, 1)
}

function closeOnOutsideClick(event: MouseEvent) {
  if (open.value && !root.value?.contains(event.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('click', closeOnOutsideClick))
onBeforeUnmount(() => document.removeEventListener('click', closeOnOutsideClick))
</script>

<template>
  <div
    ref="root"
    class="filter"
    @keydown.esc="open = false"
  >
    <button
      type="button"
      class="filter-button"
      :class="{ on: count > 0, open }"
      :aria-expanded="open"
      aria-controls="filter-panel"
      :aria-label="count ? `Filtros: ${count} puestos` : 'Filtros'"
      title="Filtrar tareas"
      @click="open = !open"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        aria-hidden="true"
      >
        <path
          d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
      <span
        v-if="count"
        class="badge"
        aria-hidden="true"
      >{{ count }}</span>
    </button>

    <Transition name="drop">
      <div
        v-if="open"
        id="filter-panel"
        class="panel"
        role="group"
        aria-label="Filtrar tareas"
      >
        <template v-if="store.labels.value.length">
          <p class="section">
            Etiquetas
          </p>
          <button
            v-for="label in store.labels.value"
            :key="label.id"
            type="button"
            class="option"
            role="checkbox"
            :aria-checked="store.filters.labelIds.includes(label.id)"
            @click="toggle(store.filters.labelIds, label.id)"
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
              class="chip"
              :style="colorStyle(label.color)"
            >{{ label.name }}</span>
          </button>
        </template>
        <template v-if="store.people.value.length">
          <p class="section">
            Personas
          </p>
          <button
            v-for="person in store.people.value"
            :key="person.id"
            type="button"
            class="option"
            role="checkbox"
            :aria-checked="store.filters.personIds.includes(person.id)"
            @click="toggle(store.filters.personIds, person.id)"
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
              class="person-avatar"
              :style="colorStyle(person.color)"
              aria-hidden="true"
            >{{ initials(person.name) }}</span>
            <span class="person-name">{{ person.name }}</span>
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.filter { position: relative; height: 100%; }
.filter-button {
  position: relative;
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 100%;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--border);
  border-radius: 0;
  background: var(--surface);
  color: var(--text-muted);
  cursor: pointer;
}
.filter-button:active { background: var(--surface-2); }
.filter-button.open { background: var(--accent-soft); color: var(--accent-strong); }
.filter-button.on { background: var(--brand); color: #fff; }
.badge {
  position: absolute;
  top: 0.35rem;
  right: 0.3rem;
  display: grid;
  place-items: center;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.25rem;
  border-radius: 999px;
  background: #fff;
  color: var(--brand);
  font-size: 0.68rem;
  font-weight: 900;
}

/* The list hangs from the cell as more rows, square like everything else. */
.panel {
  position: absolute;
  right: 0;
  top: 100%;
  z-index: 30;
  width: min(18rem, calc(100vw - 1rem));
  max-height: min(70dvh, 32rem);
  overflow-y: auto;
  border: 1px solid var(--border);
  border-bottom: 0;
  background: var(--surface);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.18);
}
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
.option {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0 1rem;
  border: 0;
  border-bottom: 1px solid var(--border);
  background: none;
  text-align: left;
  cursor: pointer;
}
.option:active { background: var(--surface-2); }
.option .chip { font-size: 0.9rem; }
.person-name { font-weight: 600; }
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

.drop-enter-active,
.drop-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.drop-enter-from,
.drop-leave-to { opacity: 0; transform: translateY(-6px); }
</style>
