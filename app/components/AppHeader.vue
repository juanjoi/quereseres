<script setup lang="ts">
const menu = ref<HTMLDetailsElement>()
const route = useRoute()

watch(() => route.fullPath, () => {
  if (menu.value) menu.value.open = false
})

function closeOnOutsideClick(event: MouseEvent) {
  if (menu.value?.open && !menu.value.contains(event.target as Node)) menu.value.open = false
}

onMounted(() => document.addEventListener('click', closeOnOutsideClick))
onBeforeUnmount(() => document.removeEventListener('click', closeOnOutsideClick))
</script>

<template>
  <header class="corner glass">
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
    <details
      ref="menu"
      class="menu"
    >
      <summary
        class="menu-button"
        aria-label="Menú"
      >
        <span
          class="burger"
          aria-hidden="true"
        ><span /><span /><span /></span>
      </summary>
      <ul class="menu-list glass">
        <li><NuxtLink to="/archived"><span aria-hidden="true">🗄️</span> Paneles archivados</NuxtLink></li>
        <li><NuxtLink to="/labels"><span aria-hidden="true">🏷️</span> Etiquetas</NuxtLink></li>
        <li><NuxtLink to="/people"><span aria-hidden="true">🧑‍🤝‍🧑</span> Personas</NuxtLink></li>
        <li><NuxtLink to="/trash"><span aria-hidden="true">🗑️</span> Papelera</NuxtLink></li>
        <li><NuxtLink to="/data"><span aria-hidden="true">💾</span> Copia de los datos</NuxtLink></li>
      </ul>
    </details>
  </header>
</template>

<style scoped>
.corner {
  position: fixed;
  top: calc(0.75rem + env(safe-area-inset-top));
  left: calc(0.75rem + env(safe-area-inset-left));
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem;
  border-radius: 999px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: var(--tap);
  padding: 0 0.6rem 0 0.4rem;
  border-radius: 999px;
  font-weight: 900;
  font-size: 1.1rem;
  color: var(--accent);
  text-decoration: none;
}
.brand img { transition: transform 0.3s ease; }
.brand:hover img { transform: rotate(-10deg) scale(1.08); }
.menu { position: relative; }
.menu-button {
  display: grid;
  place-items: center;
  width: var(--tap);
  height: var(--tap);
  border-radius: 50%;
  cursor: pointer;
  list-style: none;
  transition: background-color 0.15s ease;
}
.menu-button::-webkit-details-marker { display: none; }
.menu-button:hover { background: var(--surface-2); }
.burger { display: grid; gap: 4px; width: 18px; }
.burger span {
  height: 2px;
  border-radius: 2px;
  background: var(--text);
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.menu[open] .burger span:nth-child(1) { transform: translateY(6px) rotate(45deg); }
.menu[open] .burger span:nth-child(2) { opacity: 0; }
.menu[open] .burger span:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }
.menu-list {
  position: absolute;
  left: 0;
  top: calc(100% + 0.6rem);
  min-width: 15rem;
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  border-radius: 18px;
  background: var(--surface);
  animation: drop-in 0.18s ease-out;
  transform-origin: top left;
}
.menu-list a {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: var(--tap);
  padding: 0 0.75rem;
  border-radius: 12px;
  color: var(--text);
  font-weight: 600;
  text-decoration: none;
}
.menu-list a:hover { background: var(--surface-2); }
@keyframes drop-in {
  from { opacity: 0; transform: translateY(-6px) scale(0.96); }
  to { opacity: 1; transform: none; }
}
</style>
