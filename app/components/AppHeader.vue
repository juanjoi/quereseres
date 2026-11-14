<script setup lang="ts">
const menu = ref<HTMLDetailsElement>()
const route = useRoute()

watch(() => route.fullPath, () => {
  if (menu.value) menu.value.open = false
})
</script>

<template>
  <header class="header">
    <NuxtLink
      to="/"
      class="brand"
      aria-label="Quereseres, inicio"
    >
      <img
        src="/favicon.svg"
        alt=""
        width="30"
        height="30"
      >
      <span class="brand-name">Quereseres</span>
    </NuxtLink>
    <BoardsBar class="bar" />
    <details
      ref="menu"
      class="menu"
    >
      <summary
        class="btn btn-ghost btn-icon"
        aria-label="Menú"
      >
        <span aria-hidden="true">☰</span>
      </summary>
      <ul class="menu-list">
        <li><NuxtLink to="/archived">Paneles archivados</NuxtLink></li>
        <li><NuxtLink to="/labels">Etiquetas</NuxtLink></li>
        <li><NuxtLink to="/people">Personas</NuxtLink></li>
        <li><NuxtLink to="/trash">Papelera</NuxtLink></li>
        <li><NuxtLink to="/data">Copia de los datos</NuxtLink></li>
      </ul>
    </details>
  </header>
</template>

<style scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  padding-top: max(0.25rem, env(safe-area-inset-top));
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: var(--tap);
  padding: 0 0.5rem 0 0.25rem;
  font-weight: 900;
  font-size: 1.1rem;
  color: var(--accent);
  text-decoration: none;
}
.brand img { transition: transform 0.3s ease; }
.brand:hover img { transform: rotate(-10deg) scale(1.08); }
.bar { flex: 1; min-width: 0; }
.menu { position: relative; }
.menu summary { list-style: none; }
.menu summary::-webkit-details-marker { display: none; }
.menu-list {
  position: absolute;
  right: 0;
  top: calc(100% + 0.25rem);
  min-width: 14rem;
  margin: 0;
  padding: 0.25rem;
  list-style: none;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
.menu-list a {
  display: flex;
  align-items: center;
  min-height: var(--tap);
  padding: 0 0.75rem;
  border-radius: 8px;
  color: var(--text);
  text-decoration: none;
}
.menu-list a:hover { background: var(--surface-2); }
@media (max-width: 480px) {
  .brand-name { display: none; }
}
</style>
