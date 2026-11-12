<script setup lang="ts">
import type { Label } from '#shared/schemas'

defineProps<{ label: Label }>()
</script>

<template>
  <span
    class="chip"
    :style="colorStyle(label.color)"
  >{{ label.name }}</span>
</template>
