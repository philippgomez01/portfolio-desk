export default defineNuxtConfig({
  compatibilityDate: '2026-07-01',
  devtools: { enabled: false },

  // Internal tool behind a login: nothing to index and nothing to render for
  // anonymous visitors, so the UI is a client-rendered app over the JSON API.
  ssr: false,

  app: {
    head: {
      title: 'Portfolio Desk',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'robots', content: 'noindex, nofollow' }],
    },
  },

  // Order matters: library tokens and component support styles first, then this app's colours.
  css: ['~/theme/base.css', '~/assets/css/ui-theme.css'],

  modules: ['@pinia/nuxt'],

  runtimeConfig: {
    public: {
      // 'local' or 'entra'. Not a secret: the login page needs it to pick a flow.
      authMode: process.env.AUTH_MODE === 'entra' ? 'entra' : 'local',
    },
  },

  routeRules: {
    '/**': {
      headers: {
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      },
    },
    // Portfolio data must never sit in a shared or browser cache.
    '/api/**': { headers: { 'Cache-Control': 'no-store' } },
  },

  typescript: { strict: true },
})
