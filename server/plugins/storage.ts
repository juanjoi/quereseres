import { useService } from '../http/service'

const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000

/** Opens the storage at startup and purges the trash periodically (RF-55). */
export default defineNitroPlugin((nitroApp) => {
  // Prerendering the SPA shell at build time needs no data.
  if (import.meta.prerender) return

  const days = Number(useRuntimeConfig().trashRetentionDays)
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error(`Invalid trash retention: ${useRuntimeConfig().trashRetentionDays}`)
  }

  const purge = async () => {
    try {
      const removed = await (await useService()).purgeExpired(days)
      if (removed > 0) console.info(`[trash] purged ${removed} task(s) older than ${days} days`)
    }
    catch (error) {
      console.error('[trash] purge failed', error)
    }
  }

  void purge()
  const timer = setInterval(purge, PURGE_INTERVAL_MS)
  timer.unref()
  nitroApp.hooks.hook('close', () => clearInterval(timer))
})
