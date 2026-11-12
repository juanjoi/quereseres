<script setup lang="ts">
import type { Person } from '#shared/schemas'

defineProps<{ person: Person }>()
</script>

<template>
  <span
    class="avatar"
    :style="colorStyle(person.color)"
    :title="person.name"
  >
    <span aria-hidden="true">{{ initials(person.name) }}</span>
    <span class="visually-hidden">{{ person.name }}</span>
  </span>
</template>

<style scoped>
.avatar {
  display: inline-grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
  font-size: 0.7rem;
  font-weight: 700;
  background: var(--chip-bg);
  color: var(--chip-fg);
  border: 2px solid var(--surface);
}
</style>
