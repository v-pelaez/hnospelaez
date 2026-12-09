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
- **Deployment:** Static output (`nuxt generate`), published by GitHub Actions (rsync to the VPS and an image on GHCR)

## Audit

Initial state of the repository and prioritized findings: [`docs/audit.md`](./docs/audit.md). Lighthouse measurements: [before](./docs/lighthouse/before/README.md) (production) and [after](./docs/lighthouse/after/README.md) (branch preview). Comparison and final status of each finding: [`docs/audit.md`](./docs/audit.md#beforeafter-comparison).

Summary (mobile, Performance / Accessibility / Best practices / SEO): 67 / 95 / 82 / 92 before; 70 / 100 / 100 / 69 after (the preview's SEO score drops only because of the `noindex` on `workers.dev`; re-measure in production). Some findings are pending from the owner (www redirect, robots.txt managed by Cloudflare, GA ID in the build variables, legal texts).

## Local Development

### Setup

```bash
git clone https://github.com/v-pelaez/hnospelaez.git
cd hnospelaez
npm install
```

### Environment Variables

Optional `.env` file in the project root to enable Google Analytics locally. In production the same variable must be defined as the repository variable `NUXT_PUBLIC_GTAG_ID` in GitHub (the CI build of `main` reads it), otherwise the site is published without analytics:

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

**CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `npm run check` and `npm run generate` (Node 22) on every pull request and on pushes to `main` and `dev`. On a push to `main`, once those checks pass, two more jobs run:

- `deploy` uploads the generated site to the VPS over rsync. It is off unless the repository variable `HNOSPELAEZ_DEPLOY` is `true`, and it uses the secrets of the `production` environment. It is the current way of publishing the site.
- `publish-image` packages the same site as an image on GHCR (see below). It does not touch the server.

Cloudflare Workers hosted the site before and `wrangler.jsonc` no longer exists; pushes to `dev` and pull requests are not deployed anywhere.

- 404 page: `npm run generate` also emits `.output/public/404.html`, rendered from [`app/error.vue`](./app/error.vue) (`noindex`, not in the sitemap, root-absolute asset URLs so it works at any path depth). The web server must return it for unknown URLs (nginx: `error_page 404 /404.html;`). `experimental.prerenderErrorPages` in `nuxt.config.ts` is what makes Nuxt server-render it instead of emitting an empty client-only shell.

### Image published to GHCR

On every push to `main`, the `publish-image` job packages the exact site that passed the checks as an image, so a server can pull it and verify where it came from instead of trusting files pushed to it.

What the job does:

1. Takes the generated site from the `quality` job (built with the Analytics ID) and writes `version.json` at its root, containing `{"commit": "<full sha>"}`. The file exists only inside the image: the current rsync deploy does not upload it, so `https://hermanospelaez.com/version.json` will answer only once the site is deployed from the image.
2. Builds an image `FROM scratch` with the files in `/site/` (see [`.github/image/Dockerfile`](./.github/image/Dockerfile)). It has no `CMD`: it is never run, only unpacked. The build receives no secrets, and [`Dockerfile.dockerignore`](./.github/image/Dockerfile.dockerignore) keeps `.env*` and `.git` out of it.
3. Pushes it by digest, checks its contents with [`.github/scripts/verify-image-contents.sh`](./.github/scripts/verify-image-contents.sh) (no symlinks or hard links, no `.env*` or `.git` entries, `version.json` names the commit, the home page carries the Analytics ID), and only then gives it the tag.
4. Creates a build provenance attestation for the image digest and stores it in the registry.

The result is `ghcr.io/v-pelaez/hermanospelaez-site:sha-<full commit sha>`. Tags are per commit, so a new push never moves the tag of an older commit. Always refer to an image by its digest (`@sha256:...`), which is what the attestation signs.

**Verify an image** (needs the GitHub CLI; the digest is in the `publish-image` job log, or in `docker buildx imagetools inspect ghcr.io/v-pelaez/hermanospelaez-site:sha-<commit>`):

```bash
gh attestation verify oci://ghcr.io/v-pelaez/hermanospelaez-site@<digest> --repo v-pelaez/hnospelaez
```

The output names the commit and the workflow that built the image.

**Unpack an image to inspect it** (it has no command to run, so `docker run` does not work; export the files instead):

```bash
docker pull ghcr.io/v-pelaez/hermanospelaez-site:sha-<commit>
docker save ghcr.io/v-pelaez/hermanospelaez-site:sha-<commit> -o site-image.tar
mkdir site-image && tar -xf site-image.tar -C site-image   # then open the layer file(s) listed in manifest.json
```

**Google Analytics ID:** it is the repository variable `NUXT_PUBLIC_GTAG_ID` (Settings → Secrets and variables → Actions → Variables). It is public, so it is a variable, not a secret. Only the build of `main` receives it. If it is not set, the job warns and publishes an image without analytics.

**Needs owner (once):** GitHub creates the package as private. After the first push to `main` that publishes it, make it public: GitHub → your profile → Packages → `hermanospelaez-site` → Package settings → Change visibility → Public. Without it the server cannot pull the image anonymously.

### Security headers and canonical domain

Security and cache headers live in [`public/_headers`](./public/_headers) (CSP, HSTS, nosniff, referrer, permissions, immutable cache for `/_nuxt/*`). The canonical domain is the apex `https://hermanospelaez.com`; `www` must redirect to it.

**Needs owner:** create a Cloudflare Redirect Rule `www.hermanospelaez.com/*` → `https://hermanospelaez.com/${1}` (301, preserve query string), with the `www` DNS record proxied. Details in [`docs/audit.md`](./docs/audit.md).

### Hosting history

WordPress → GitHub Pages (GitHub Actions workflow, now removed, together with the `CNAME` file) → Cloudflare Workers → VPS, deployed from GitHub Actions (current).

## License

This project is licensed under the [MIT License](./LICENSE).

The Hermanos Peláez name, logo, brand assets and photographs are not covered by this license; all rights reserved. See [NOTICE](./NOTICE).
