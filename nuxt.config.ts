// Public Umami website ID; only the production build gets one
const umamiWebsiteId = process.env.NUXT_PUBLIC_UMAMI_WEBSITE_ID || "";

// Base Nuxt configuration to generate the static site (SSG)
export default defineNuxtConfig({

  // Set the compatibility date to avoid abrupt changes in future updates
  compatibilityDate: "2026-07-29",

  modules: ["@nuxt/eslint", "@nuxtjs/tailwindcss", "@primevue/nuxt-module", "nuxt-gtag", "@nuxtjs/sitemap"],

  // Cookieless statistics (Umami): on every page, whatever the cookie choice. No ID, no script tag.
  // data-domains makes a copy opened anywhere else (localhost, a preview) record nothing.
  // async, not defer: deferred scripts share a queue with the app module, so a slow or hung stats
  // server would block hydration. data-exclude-hash: section links (/#about) must not count as visits.
  // data-exclude-search: the router rewrites the address while hydrating, which counted a visit with a
  // query string more than once. So campaign parameters (?utm_source, ?gclid) are not recorded
  app: {
    head: {
      script: umamiWebsiteId
        ? [
            {
              src: "https://stats.vpelaez.com/script.js",
              async: true,
              "data-website-id": umamiWebsiteId,
              "data-domains": "hermanospelaez.com",
              "data-exclude-hash": "true",
              "data-exclude-search": "true",
            },
          ]
        : [],
    },
  },

  // Canonical domain (apex); used by @nuxtjs/sitemap
  site: {
    url: "https://hermanospelaez.com",
  },

  // Legal pages with noindex: excluded from the sitemap
  sitemap: {
    exclude: ["/aviso-legal", "/cookies", "/politica-privacidad"],
  },

  primevue: {
    options: {
      unstyled: true,
    },
  },

  // Force prerendering for all routes to ensure the best SEO
  routeRules: {
    "/**": { prerender: true },
  },

  // By default `nuxt generate` emits 404.html as an empty client-only shell. This renders app/error.vue
  // on the server so 404.html is real HTML (with the noindex meta) that the web server returns for unknown URLs.
  experimental: {
    prerenderErrorPages: [404],
  },

  // typeCheck stays false in dev so it does not block Vite; checking is done with `npm run typecheck` (and `npm run check`)
  // TypeScript stays strict, but real-time checking is delegated elsewhere to avoid blocking the Vite server
  typescript: {
    strict: true,
    typeCheck: false,
  },
  gtag: {
    id: process.env.NUXT_PUBLIC_GTAG_ID || "",
    // Do not load gtag.js until the user accepts (useCookieConsent does it)
    initMode: "manual",
    initCommands: [
      [
        "consent",
        "default",
        {
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
          analytics_storage: "denied",
          wait_for_update: 500,
        },
      ],
    ],
  },
  devtools: { enabled: false },
});