<script setup lang="ts">
const boards = useBoards()
const sync = useSync()
const toasts = useToasts()

onMounted(async () => {
  sync.start()
  try {
    await boards.load()
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
})
</script>

<template>
  <div class="app">
    <NuxtPwaManifest />
    <AppHeader />
    <p
      v-if="!sync.online.value"
      class="offline"
      role="status"
    >
      Sin conexión: se muestra lo último que se cargó, en solo lectura.
    </p>
    <main class="main">
      <NuxtPage />
    </main>
    <ToastHost />
  </div>
</template>

<style scoped>
.app { min-height: 100dvh; display: flex; flex-direction: column; }
.main { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.offline {
  margin: 0;
  padding: 0.5rem 1rem;
  text-align: center;
  background: var(--amber-bg);
  color: var(--amber-fg);
  font-size: 0.875rem;
}
</style>
