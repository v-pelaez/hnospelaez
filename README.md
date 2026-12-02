# Carpintería Artesanal Hermanos Peláez — Corporate Website

Production corporate website for a local carpentry business, live at **[hermanospelaez.com](https://hermanospelaez.com/)**.


![Carpintería Artesanal Hermanos Peláez — Desktop Preview](./docs/preview.png)

## Context & Architectural Decisions

This project migrated the company's web presence from **WordPress** to a **Static Site Generation (SSG)** architecture to meet a tight delivery schedule, eliminate CMS and backend maintenance overhead, and prioritize performance and technical SEO.

- **Zero-backend static showcase:** As an informational showcase for a local SME that requires no authentication or dynamic transactions, backend infrastructure was intentionally omitted. Customer inquiries are handled directly via **WhatsApp** and **`mailto:`** links.
- **Data-driven content:** Client entries live in a local typed data file (`app/data/clients.ts`), decoupled from the components, so occasional updates stay simple and version-controlled without a CMS.
- **Full static prerendering (SSG):** All routes are prerendered at build time with Nuxt and served through Cloudflare.
- **Privacy-first analytics (GDPR):** Configured with `nuxt-gtag` and **Google Consent Mode v2**, defaulting storage and analytics signals to `denied` until explicit user consent is granted.
- **Unstyled UI architecture:** Uses **PrimeVue 5** in `unstyled` mode alongside **Tailwind CSS** for full styling control.

## Tech Stack

- **Framework:** Nuxt 4 · Vue 3 · Vue Router 5
- **Language:** TypeScript (strict mode + `nuxi typecheck` / `vue-tsc`)
- **UI & Styling:** Tailwind CSS · PrimeVue 5 (`unstyled: true`)
- **SEO & Analytics:** `@nuxtjs/sitemap`, `robots.txt`, `nuxt-gtag` (Consent Mode v2)
- **Deployment:** Prerendered pages served by Cloudflare Workers (static assets); Cloudflare builds with `npm run build`, CI runs `npm run generate` (see [Deployment](#deployment))

## Auditoría

Estado inicial del repositorio y hallazgos priorizados: [`docs/audit.md`](./docs/audit.md). Mediciones Lighthouse: [antes](./docs/lighthouse/before/README.md) (producción) y [después](./docs/lighthouse/after/README.md) (preview de la rama). Comparativa y estado final de cada hallazgo: [`docs/audit.md`](./docs/audit.md#comparativa-antesdespués).

Resumen (móvil, Rendimiento / Accesibilidad / Buenas prácticas / SEO): 67 / 95 / 82 / 92 antes; 70 / 100 / 100 / 69 después (el SEO del preview baja solo por el `noindex` de `workers.dev`; remedir en producción). Hay hallazgos pendientes del dueño (redirección www, robots.txt gestionado por Cloudflare, ID de GA en las variables de build, textos legales).

## Local Development

### Setup

```bash
git clone https://github.com/v-pelaez/hnospelaez.git
cd hnospelaez
npm install
```

### Environment Variables

Optional `.env` file in the project root to enable Google Analytics locally. In production the same variable must be defined in Cloudflare's build variables, otherwise the site is deployed without analytics:

```env
NUXT_PUBLIC_GTAG_ID=G-XXXXXXXXXX
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Run TypeScript type checking (`nuxi typecheck`) |
| `npm run lint` | Run ESLint |
| `npm run format:check` | Check Prettier formatting (`npm run format` to fix) |
| `npm run check` | Run lint, format check and typecheck |
| `npm run generate` | Generate the static site for production |
| `npm run build` | Build the application for production |
| `npm run preview` | Preview the production build locally |

## Deployment

**CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `npm run check` and `npm run generate` (Node 22) on every pull request and on pushes to `main` and `dev`. It is only a quality gate and never deploys; deployment is handled by Cloudflare's Git integration.

The site is deployed on **Cloudflare Workers with static assets**, using Cloudflare's Git integration (Worker/project `hnospelaez`, custom domain `hermanospelaez.com`). The configuration is versioned in [`wrangler.jsonc`](./wrangler.jsonc).

Build settings in the Cloudflare dashboard (Workers & Pages → `hnospelaez` → Settings → Build):

| Setting | Value |
| --- | --- |
| Production branch | `main` (builds for other branches are enabled) |
| Build command | `npm run build` |
| Deploy command (`main`) | `npx wrangler deploy` |
| Version command (other branches) | `npx wrangler versions upload` |
| Root directory | `/` |
| Watch paths | include `*`; exclude `node_modules/**`, `.git/` |

- Push to `main` → Cloudflare builds and deploys to production.
- Push to any other branch → Cloudflare builds and uploads a new version without deploying it; it is reachable through its preview URL (`*-hnospelaez.<subdomain>.workers.dev`).
- Domains: `wrangler.jsonc` declares `hermanospelaez.com` as a Custom Domain (a hostname served directly by the Worker) and disables the production `hnospelaez.<subdomain>.workers.dev` URL (`workers_dev: false`). `preview_urls: true` is set explicitly so branch previews stay enabled, because its default can follow `workers_dev`. `www` is not declared: it is handled in the Cloudflare zone.
- Build output: `routeRules: { "/**": { prerender: true } }` in [`nuxt.config.ts`](./nuxt.config.ts) makes `npm run build` prerender the site's pages into `.output/public`, which Cloudflare serves as static assets. Inside Workers Builds, Nitro (Nuxt's server engine) also generates a server Worker in `.output/server` for requests that match no file, and points Wrangler to `.output/server/wrangler.json`, a config generated from `wrangler.jsonc`.
- Known limitation: unlike `npm run generate`, `npm run build` does not write `404.html` or `sitemap.xml`. In production the server Worker answers the sitemap and unknown URLs: requests that ask for HTML (`Accept: text/html`, as browsers do) get a 404 with an HTML page (`Content-Type: text/html`), while other clients (such as `Accept: */*`) get a 404 with a JSON error. Neither of these 404 responses carries the `Strict-Transport-Security` or `Permissions-Policy` headers from [`public/_headers`](./public/_headers) (the home page has them), and the HTML one has no `Content-Security-Policy`.
- Optional local validation (no login needed): `npm run build && npx wrangler deploy --dry-run`. Prefix the build with `WORKERS_CI=1` (Bash syntax) to reproduce the Workers Builds output.
- Observability: `observability` is intentionally not enabled in `wrangler.jsonc`. Use Workers Metrics in the dashboard and Cloudflare Web Analytics instead (see D4 in [`docs/audit.md`](./docs/audit.md); that decision assumed a Worker without code, which is not the case with the current build command).

### Security headers and canonical domain

Security and cache headers live in [`public/_headers`](./public/_headers) (CSP, HSTS, nosniff, referrer, permissions, immutable cache for `/_nuxt/*`). The canonical domain is the apex `https://hermanospelaez.com`; `www` must redirect to it.

**Needs owner:** create a Cloudflare Redirect Rule `www.hermanospelaez.com/*` → `https://hermanospelaez.com/${1}` (301, preserve query string), with the `www` DNS record proxied. Details in [`docs/audit.md`](./docs/audit.md).

### Hosting history

WordPress → GitHub Pages (GitHub Actions workflow, now removed, together with the `CNAME` file) → Cloudflare Workers (current).
