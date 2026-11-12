<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

useHead({ title: 'Etiquetas · Quereseres' })
</script>

<template>
  <div class="page">
    <h1>Etiquetas</h1>
    <p class="muted">
      Son comunes a todos los paneles. También se crean al escribirlas en una tarea.
    </p>
    <CatalogManager
      resource="labels"
      :max-length="LIMITS.labelName"
      noun="etiqueta"
      remove-warning="Se quitará de todas las tareas."
    />
  </div>
</template>
