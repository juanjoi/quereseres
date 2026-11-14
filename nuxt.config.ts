// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({

  modules: ['@nuxt/eslint', '@vite-pwa/nuxt'],
  ssr: false,
  devtools: { enabled: false },

  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: 'Quereseres',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Tareas pendientes de casa en tableros kanban' },
        { name: 'theme-color', content: '#7c3aed' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  css: ['~/assets/css/main.css'],

  // Overridable at runtime with NUXT_DATA_DIR, NUXT_TRASH_RETENTION_DAYS and NUXT_ALLOWED_ORIGINS.
  runtimeConfig: {
    dataDir: './data',
    trashRetentionDays: '30',
    allowedOrigins: '',
  },
  compatibilityDate: '2026-11-01',

  // The SPA shell is prerendered so the service worker can serve it offline.
  nitro: {
    prerender: {
      routes: ['/'],
    },
  },

  typescript: {
    strict: true,
  },
  telemetry: false,

  eslint: {
    config: {
      stylistic: true,
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Quereseres',
      short_name: 'Quereseres',
      description: 'Tareas pendientes de casa en tableros kanban',
      lang: 'es',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      theme_color: '#7c3aed',
      background_color: '#f5f4f9',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//, /^\/health/],
      globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      runtimeCaching: [
        {
          // Read-only offline mode (RNF-12): last known API responses.
          // `/api/changes` is left out: it is how the app notices it is offline.
          urlPattern: ({ url, request }) => request.method === 'GET'
            && url.pathname.startsWith('/api/')
            && !['/api/changes', '/api/export'].includes(url.pathname),
          handler: 'NetworkFirst',
          options: {
            cacheName: 'api',
            networkTimeoutSeconds: 4,
            expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
          },
        },
      ],
    },
    client: {
      installPrompt: false,
    },
    devOptions: {
      enabled: false,
    },
  },
})
