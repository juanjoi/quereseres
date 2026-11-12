<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

useHead({ title: 'Personas · Quereseres' })
</script>

<template>
  <div class="page">
    <h1>Personas</h1>
    <p class="muted">
      Las personas de casa a las que se asignan tareas. No son cuentas de usuario.
    </p>
    <CatalogManager
      resource="people"
      :max-length="LIMITS.personName"
      noun="persona"
      remove-warning="Se quitará de sus tareas; su nombre seguirá en el historial."
    />
  </div>
</template>
