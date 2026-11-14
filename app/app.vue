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
    <BoardsBar />
    <main class="main">
      <p
        v-if="!sync.online.value"
        class="offline"
        role="status"
      >
        Sin conexión: se muestra lo último que se cargó, en solo lectura.
      </p>
      <NuxtPage />
    </main>
    <ToastHost />
  </div>
</template>

<style scoped>
.app { min-height: 100dvh; }
/* Room for the floating corner and dock, so nothing stays hidden under them. */
.main {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  padding: var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left);
}
.offline {
  margin: 0 0.5rem 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 999px;
  text-align: center;
  background: var(--amber-bg);
  color: var(--amber-fg);
  font-size: 0.875rem;
  font-weight: 600;
}
</style>
