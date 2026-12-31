# Carpintería Artesanal Hermanos Peláez — Corporate Website

Production corporate website for a local carpentry business, live at **[hermanospelaez.com](https://hermanospelaez.com/)**.


![Carpintería Artesanal Hermanos Peláez — Desktop Preview](./docs/preview.png)

## Context & Architectural Decisions

This project migrated the company's web presence from **WordPress** to a **Static Site Generation (SSG)** architecture to meet a tight delivery schedule, eliminate CMS and backend maintenance overhead, and prioritize performance and technical SEO.

- **Zero-backend static showcase:** As an informational showcase for a local SME that requires no authentication or dynamic transactions, backend infrastructure was intentionally omitted. Customer inquiries are handled directly via **WhatsApp**, **`tel:`** and **`mailto:`** links.
- **Data-driven content:** Client entries live in a local typed data file (`app/data/clients.ts`), decoupled from the components, so occasional updates stay simple and version-controlled without a CMS.
- **Full static prerendering (SSG):** All routes are prerendered at build time with Nuxt and served as static files by Nginx on a VPS.
- **Privacy-first analytics (GDPR):** Visits and clicks on the contact links (WhatsApp, phone, email and copying the address) are counted with **Umami**, self-hosted and cookieless, on every page. Google Analytics (`nuxt-gtag` and **Google Consent Mode v2**) stays `denied` and is not loaded until the user explicitly consents.
- **Unstyled UI architecture:** Uses **PrimeVue 5** in `unstyled` mode alongside **Tailwind CSS** for full styling control.

## Tech Stack

- **Framework:** Nuxt 4 · Vue 3 · Vue Router 5
- **Language:** TypeScript (strict mode + `nuxi typecheck` / `vue-tsc`)
- **UI & Styling:** Tailwind CSS · PrimeVue 5 (`unstyled: true`)
- **SEO & Analytics:** `@nuxtjs/sitemap`, `robots.txt`, `nuxt-gtag` (Consent Mode v2), Umami (cookieless)
- **Deployment:** Static output (`nuxt generate`), built into an image by CI on Forgejo, deployed to the VPS from a tag the owner signs and served by Nginx

## Audit

The audit dates from the technical review made while the site was still hosted on Cloudflare Workers, so its hosting notes describe that setup. Initial state of the repository and prioritized findings: [`docs/audit.md`](./docs/audit.md). Lighthouse measurements: [before](./docs/lighthouse/before/README.md) (production) and [after](./docs/lighthouse/after/README.md) (branch preview). Comparison and final status of each finding: [`docs/audit.md`](./docs/audit.md#beforeafter-comparison).

Summary (mobile, Performance / Accessibility / Best practices / SEO): 67 / 95 / 82 / 92 before; 70 / 100 / 100 / 69 after (the preview's SEO score drops only because of the `noindex` on `workers.dev`). In production, Accessibility, Best practices and SEO are 100 (Lighthouse 13.9, mobile, median of three runs).

Since the audit, Nginx handles the `www` redirect, `robots.txt` is no longer modified by Cloudflare and the Analytics ID is set for the production build. The audit leaves the legal texts pending the owner's review.

## Local Development

### Setup

```bash
git clone https://github.com/v-pelaez/hnospelaez.git
cd hnospelaez
npm install
```

### Environment Variables

Optional `.env` file in the project root to enable Google Analytics or the Umami script locally. In production the same variables come from Forgejo (see [Deployment](#deployment)). Umami records visits to `hermanospelaez.com` only, so nothing is counted from localhost:

```env
NUXT_PUBLIC_GTAG_ID=G-XXXXXXXXXX
NUXT_PUBLIC_UMAMI_WEBSITE_ID=<website ID from Umami>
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

The code is developed on a self-hosted Forgejo; this GitHub repository is a read-only copy that Forgejo mirrors to.

**CI on Forgejo:** [`.forgejo/workflows/ci.yml`](./.forgejo/workflows/ci.yml) runs on every pull request: the checks below, plus a build of the site image that is verified and not published.

**CI on GitHub:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `npm run check`, `npm run test:scripts` and `npm run generate` (Node 22) on every pull request and on pushes to `main` and `dev`. It publishes and deploys nothing, and it holds no deploy secrets.

**Publishing and deploy (Forgejo):** a push to `main` runs [`.forgejo/workflows/publish-image.yml`](./.forgejo/workflows/publish-image.yml): it runs the same checks, generates the site with the Analytics and Umami IDs and packages it as an image (`FROM scratch`, the files in `/site/`, never run) in Forgejo's own registry. The image prints its digest. To go live, the owner signs a tag `deploy-hermanospelaez-<date>` that names that digest; a workflow delivers the tag and the image to the server's drop-off folder, and the server applies it only after checking the owner's signature. Cloudflare Workers hosted the site before and `wrangler.jsonc` no longer exists; pushes to `dev` and pull requests are not deployed anywhere. Details of the workflows, their variables and secrets, and the branch and tag protection are in [`.forgejo/README.md`](./.forgejo/README.md).

`https://hermanospelaez.com/version.json` answers with the commit the live site was built from.

- 404 page: `npm run generate` also emits `.output/public/404.html`, rendered from [`app/error.vue`](./app/error.vue) (`noindex`, not in the sitemap, root-absolute asset URLs so it works at any path depth). Nginx returns it for unknown URLs (`error_page 404 /404.html;`). `experimental.prerenderErrorPages` in `nuxt.config.ts` is what makes Nuxt server-render it instead of emitting an empty client-only shell.

**Google Analytics ID:** it is the repository variable `NUXT_PUBLIC_GTAG_ID` on Forgejo (repository settings, Actions, Variables). It is public, so it is a variable, not a secret. Only the build of `main` receives it. If it is not set, the job warns and publishes an image without Google Analytics.

**Umami website ID:** it is the repository variable `NUXT_PUBLIC_UMAMI_WEBSITE_ID` on Forgejo (**Settings > Actions > Variables**). It is public, so it is a variable, not a secret. Only the build of `main` receives it. If it is not set, the job warns and the site has no Umami script. The CSP that Nginx sends (kept outside this repository) must allow `https://stats.vpelaez.com` in `script-src` and `connect-src`.

### Security headers and canonical domain

Nginx sends the security and cache headers (CSP, HSTS, nosniff, referrer, permissions, immutable cache for `/_nuxt/*`) from the server configuration, which is kept outside this repository. The canonical domain is the apex `https://hermanospelaez.com`, and Nginx redirects `www` to it with a 301.

[`public/_headers`](./public/_headers) is left over from Cloudflare Workers: Nginx does not read it, so editing it changes no header on the live site.

### Hosting history

WordPress → GitHub Pages → Cloudflare Workers → VPS with Nginx, deployed from GitHub Actions → the same VPS, deployed from Forgejo with a signed tag (current).

## License

This project is licensed under the [MIT License](./LICENSE).

The Hermanos Peláez name, logo, brand assets and photographs are not covered by this license; all rights reserved. See [NOTICE](./NOTICE).
