<script setup lang="ts">
import { COLORS, type Color } from '#shared/schemas'

const model = defineModel<Color>({ required: true })
/** Compact: smaller swatches, for the label and person dropdown. */
defineProps<{ label?: string, compact?: boolean }>()
</script>

<template>
  <fieldset
    class="colors"
    :class="{ compact }"
  >
    <legend class="visually-hidden">
      {{ label ?? 'Color' }}
    </legend>
    <label
      v-for="color in COLORS"
      :key="color"
      class="swatch"
      :style="colorStyle(color)"
      :title="COLOR_NAMES[color]"
    >
      <input
        v-model="model"
        type="radio"
        :value="color"
        class="visually-hidden"
      >
      <span class="visually-hidden">{{ COLOR_NAMES[color] }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.colors { display: flex; flex-wrap: wrap; gap: 0.25rem; border: 0; margin: 0; padding: 0; }
.swatch {
  width: var(--tap);
  height: var(--tap);
  border-radius: 50%;
  background: var(--chip-bg);
  border: 3px solid var(--surface);
  box-shadow: 0 0 0 1px var(--border);
  cursor: pointer;
}
.compact .swatch { width: 2.25rem; height: 2.25rem; border-width: 2px; }
.swatch:has(input:checked) { box-shadow: 0 0 0 3px var(--chip-fg); }
.swatch:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
