import type { Changes } from '#shared/schemas'

const POLL_MS = 30_000

const online = ref(true)
/** Increases whenever another device changed data, so open views reload (RF-60). */
const remoteChanges = ref(0)
let revision: string | null = null
let started = false

/** Online state and polling for changes made on other devices. */
export function useSync() {
  function start() {
    if (started) return
    started = true
    online.value = navigator.onLine
    window.addEventListener('online', () => {
      online.value = true
      void check()
    })
    window.addEventListener('offline', () => {
      online.value = false
    })
    window.addEventListener('focus', () => void check())
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void check()
    })
    setInterval(() => {
      if (document.visibilityState === 'visible') void check()
    }, POLL_MS)
    void check()
  }

  async function check() {
    try {
      const query = revision ? `?since=${encodeURIComponent(revision)}` : ''
      const changes = await api<Changes>(`/api/changes${query}`)
      const first = revision === null
      revision = changes.revision
      online.value = true
      if (!first && changes.changed) remoteChanges.value++
    }
    catch (error) {
      if (error instanceof ApiError && error.status === 0) online.value = false
    }
  }

  /** Our own writes also change the revision; take it so they do not count as remote. */
  async function acknowledge() {
    try {
      revision = (await api<Changes>('/api/changes')).revision
    }
    catch {
      // Next poll will catch up.
    }
  }

  return { online: readonly(online), remoteChanges: readonly(remoteChanges), start, acknowledge }
}
