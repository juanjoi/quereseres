<script setup lang="ts">
useHead({ title: 'Copia de los datos · Quereseres' })

const toasts = useToasts()
const boards = useBoards()
const importing = ref(false)

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  }
  catch {
    toasts.show('El fichero no es JSON válido.')
    return
  }
  if (!confirm('¿Sustituir todos los datos por los del fichero? Se guarda antes una copia en el servidor.')) return
  importing.value = true
  try {
    await api('/api/import', { method: 'POST', body: data })
    await boards.load()
    toasts.show('Datos importados.')
  }
  catch (error) {
    toasts.show(errorMessage(error))
  }
  finally {
    importing.value = false
  }
}
</script>

<template>
  <div class="page">
    <h1>Copia de los datos</h1>
    <section class="card">
      <h2>Exportar</h2>
      <p>Descarga todos los paneles, tareas, etiquetas, personas e historial en un fichero JSON.</p>
      <a
        class="btn btn-primary"
        href="/api/export"
        download
      >Descargar copia</a>
    </section>
    <section class="card">
      <h2>Importar</h2>
      <p>Sustituye <strong>todos</strong> los datos por los de una copia. El servidor guarda antes una copia de los actuales.</p>
      <label class="btn">
        {{ importing ? 'Importando…' : 'Elegir fichero' }}
        <input
          type="file"
          accept="application/json,.json"
          class="visually-hidden"
          :disabled="importing"
          @change="importFile"
        >
      </label>
    </section>
  </div>
</template>

<style scoped>
.card { display: grid; gap: 0.5rem; justify-items: start; padding: 1rem; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); }
.card h2 { font-size: 1.1rem; }
.card p { margin: 0; }
</style>
