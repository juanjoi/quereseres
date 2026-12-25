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
  <div
    class="app"
    :class="{ offline: !sync.online.value }"
  >
    <NuxtPwaManifest />
    <header class="top">
      <TopBar />
      <p
        v-if="!sync.online.value"
        class="status"
        role="status"
      >
        Sin conexión: se ve lo último que se cargó, en solo lectura.
      </p>
    </header>
    <main class="main">
      <NuxtPage />
    </main>
    <ToastHost />
    <ConfirmHost />
  </div>
</template>

<style scoped>
.app {
  /* How tall the sticky header is, so the board's own sticky row goes under it. */
  --top-height: calc(var(--bar-height) + env(safe-area-inset-top));
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}
.app.offline { --top-height: calc(var(--bar-height) + 2rem + env(safe-area-inset-top)); }
.top {
  position: sticky;
  top: 0;
  z-index: 20;
  padding-top: env(safe-area-inset-top);
  background: var(--surface);
}
.status {
  display: grid;
  place-items: center;
  height: 2rem;
  margin: 0;
  padding: 0 0.9rem;
  border-bottom: 1px solid var(--border);
  background: var(--warn-bg);
  color: var(--warn-fg);
  font-size: 0.85rem;
  font-weight: 700;
  text-align: center;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}
</style>
