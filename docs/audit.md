# Baseline repository audit

Date: 2026-11-23. Scope: code, SEO, accessibility, security/privacy and deployment. Every finding was verified by reading the code (or the real production response) before being recorded.

Previous Lighthouse measurement (production): see [`docs/lighthouse/before/`](./lighthouse/before/README.md) (mobile: 67 / 95 / 82 / 92; desktop: 76 / 95 / 81 / 92 for Performance / Accessibility / Best practices / SEO). Final measurement (branch preview): [`docs/lighthouse/after/`](./lighthouse/after/README.md); comparison at the end of this document.

Severity: **High** (legal or production risk, or large impact), **Medium**, **Low**. The *Result* column records the final state of each finding (resolved, partial or pending from the owner, with the reason).

## Deployment

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | The real deployment is Cloudflare Workers (static assets, Git integration, project `hnospelaez`), but the repo still has `.github/workflows/deploy.yml` (GitHub Pages on push to `main`) and `CNAME` (specific to GitHub Pages). | Confusion about which deployment is current; the workflow produces a parallel deployment that may publish a different version. | High | Remove the Pages workflow and `CNAME`; replace them with a verification CI (generate + typecheck). | Resolved: `.github/workflows/deploy.yml` and `CNAME` removed; the only workflow is `ci.yml` (check + generate, no deployment). Remaining GitHub Pages leftover: `public/.nojekyll`, harmless, left untouched. |
| D2 | Nothing from Cloudflare is versioned: no `wrangler.jsonc`, no `public/_headers`, no `_redirects`. | Irreproducible configuration that only exists in the dashboard; changes cannot be reviewed. | High | Version `wrangler.jsonc` (assets, `compatibility_date`) and `_headers`. | Partial: `wrangler.jsonc` (assets from `.output/public`) and `public/_headers` are versioned; verified on the preview (200 with CSP). There is no `_redirects`: the www to apex redirect cannot be expressed in a static-assets Worker and is a Cloudflare Redirect Rule. Pending from the owner: create it (see "Headers, cache and canonical domain") and confirm the build command in the dashboard. |
| D3 | Production serves everything with `Cache-Control: public, max-age=0, must-revalidate` (including webp images and hashed `/_nuxt/*`). | No long-lived caching: more requests and slower repeat loads. | Medium | `_headers` with `immutable` for `/_nuxt/*` and long caching for `/images/*`. | Resolved: `_headers` with one-year `immutable` for `/_nuxt/*` and 1 day for `/images/*`; HTML keeps revalidating. Check `curl -I` in production after the merge (the preview applies `_headers`, but repeat-load weight was not measured). |
| D4 | Workers observability disabled. | No request/error logs or metrics. | Low | Enable `observability` in the wrangler config. | Decision: not enabled. The Worker only serves static assets and has no code: asset requests do not invoke the Worker, so `observability` (Workers Logs/traces) would capture nothing useful. Alternative: Workers Metrics in the dashboard and Cloudflare Web Analytics (no repo changes). Needs owner: confirm in the dashboard (Workers & Pages > hnospelaez > Metrics) that the metrics show up and review cost/plan. |
| D5 | The production `robots.txt` is modified by Cloudflare (Content Signals, added lines) and differs from `public/robots.txt`; Lighthouse flags "Unknown directive" on `Content-Signal`. | Failed robots.txt audit (SEO 92 instead of 100); double source of truth. | Low | Decide whether to disable Cloudflare's "managed robots.txt" or accept it; document it. | Pending from the owner: the repo cannot change it, it is Cloudflare's "managed robots.txt" (Dashboard > Security > Settings > Bots > Managed robots.txt, or AI Crawl Control). While it is active, production SEO stays at 92 because of the `Content-Signal` directive; `public/robots.txt` remains the source of truth for the repo only. The preview does not apply it (see "Comparison"). |
| D6 | `README` mentions Node/Cloudflare without describing the deployment flow; the workflow uses Node 20 and there is no `engines` or `.nvmrc`. | Node version not pinned across CI, local and Cloudflare. | Low | Pin the Node version (`.nvmrc` / `engines`) and document the deployment. | Partial: the README documents the deployment flow and CI uses Node 22 (Nuxt 4 requires ^22.22.3 \|\| ^24.15.0). No `.nvmrc` or `engines` in `package.json` was added, so the local and Cloudflare build versions are not pinned. Pending: add them or set `NODE_VERSION` in the Cloudflare dashboard. |

## Code and quality

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | No ESLint, Prettier or tests. | No safety net or consistent style. | Medium | Add ESLint (`@nuxt/eslint`) and Prettier; minimal tests (generate smoke test). | Partial: ESLint (`@nuxt/eslint`) and Prettier configured; `npm run check` (lint + format + typecheck) and `npm run generate` run in CI. No unit tests: the only "smoke test" is that `generate` passes. No test framework was added (the site is static and has almost no logic). |
| C2 | `typescript.typeCheck: false` and no typecheck step in CI (`npm run typecheck` exists, but it is not run and currently fails before checking anything: `vue-tsc` 3.x throws `ERR_PACKAGE_PATH_NOT_EXPORTED` with `typescript` 7). | Type errors reach production undetected. | Medium | Run `npm run typecheck` in CI and fix whatever fails. | Resolved: `npm run typecheck` is part of `npm run check` and of CI, and passes. (`typescript.typeCheck` is still `false` in `nuxt.config.ts`: no typecheck during `dev`/`build`, only in `check`.) |
| C3 | `@nuxtjs/sitemap` appears twice in `modules` in `nuxt.config.ts`. | Module registered twice; noise and possibly undefined behavior. | Low | Remove the duplicate. | Resolved: duplicate removed from `modules`. |
| C4 | Commented-out code: `<PortfolioSection />` in `index.vue`, a `nitro: { preset: "github-pages" }` block and `app.baseURL` in `nuxt.config.ts`, a "Ver trabajos" button in `HeroSection.vue`. | Dead code and leftovers from the GitHub Pages migration. | Low | Remove the GitHub Pages leftovers; decide whether the portfolio is reactivated or deleted. | Resolved: removed the commented `<PortfolioSection />`, the commented `nitro`/`app.baseURL` in `nuxt.config.ts` and the commented "Ver trabajos" button in `HeroSection.vue`. The portfolio is deleted (see C5). |
| C5 | `PortfolioSection.vue` (245 lines) and `app/data/projects.ts` are unused, but the `TheHeader.vue` menu links to `/#portfolio` and `/?category=...#portfolio`, which do not exist. | Five menu links lead to the home page with no target section (broken UX). | Medium | Reactivate the portfolio or hide the "Trabajos" submenu in the meantime. | Resolved: `PortfolioSection.vue`, `app/data/projects.ts` and the `Project`/`ProjectCategory` types are deleted (nothing else referenced them; `public/images/portfolio` does not exist). The "Trabajos" submenu (already commented out) was also removed from `TheHeader.vue`: no link to `#portfolio` remains. If the portfolio is reactivated, recover it from git history. |
| C6 | CSS "kill-switch" in `app.vue` that hides `div[style*="z-index: 99999"]` and `2147483647` with `!important`. | Opaque patch against PrimeUI overlays; may hide legitimate elements. | Low | Find the real cause (PrimeVue devtools?) and remove the rule. | Justified, kept: without the rule, `@primevue/nuxt-module` shows an "Invalid PrimeUI License" notice (host `#p-license-host`, maximum z-index) over the cookie banner (verified with generate + local server + headless Edge). The rule is documented with a comment in `app.vue`; the real fix is to remove the PrimeVue module (no component is used), pending a decision. |
| C7 | The consent logic is duplicated: `CookieBanner.vue` and `cookies.vue` each implement their own banner/state with the same `localStorage` key. | Double maintenance and diverging behavior (see P1). | Medium | Extract a single `useCookieConsent` composable. | Resolved: `app/composables/useCookieConsent.ts` + a single `CookieBanner.vue`; the banner in `cookies.vue` was removed. |
| C8 | `tailwind.config.js` with `content: []` and `ClientsSection` duplicates the logo loop for the carousel. | Minor; empty config and duplicated markup. | Low | Clean up when touching those components. | Partial: `tailwind.config.js` still has `content: []` (the Nuxt Tailwind module detects the content by itself; it does not affect the output). The duplicated logo loop in `ClientsSection` is kept on purpose for the infinite carousel, but the duplicate now has `aria-hidden` and `alt=""` (A2). |

## SEO

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | A single global `useHead` in `app.vue`: same title/description for all 4 pages; no per-page `og:*`, `twitter:*` or `canonical` (an unused `seoimage.webp` exists). | Poor social previews, duplicated titles on the legal pages. | Medium | `useSeoMeta` per page + `canonical` + og:image. Configure `site.url`. | Resolved: `usePageSeo` (`app/composables/usePageSeo.ts`) sets title, description, canonical, og:* and twitter:* per page; og:site_name/locale/type, og:image (`seoimage.webp`, 1200x630, absolute apex URL) and twitter:card are in `app.vue`. Legal notice, cookies and privacy pages: `noindex, follow` (no search value; crawlable in robots.txt so the noindex is read) and excluded from the sitemap. |
| S2 | JSON-LD uses `https://www.hermanospelaez.com` although the canonical domain is the apex (`hermanospelaez.com`, like `robots.txt`). | Inconsistent entity/URL signal. | Medium | Use the apex in `@id`, `url` and `image`. | Resolved: JSON-LD uses the apex in `@id`, `url` and `image`. |
| S3 | Incomplete JSON-LD: no `openingHoursSpecification`, `sameAs`, `geo`, `priceRange`, and a generic `LocalBusiness` type. | Less eligibility for rich results/local listing. | Low | Complete the data with the client (hours, social profiles) and consider `HomeAndConstructionBusiness`/`Store`. | Partial: type `HomeAndConstructionBusiness`, `openingHoursSpecification` (Mon-Fri 08:00-18:00, from `ContactSection`), email, `legalName`, `areaServed`. Pending from the owner: `sameAs` (social profiles), `geo` (coordinates) and `priceRange`; they are not in the code and are not invented. Structure validated by hand against schema.org (no Rich Results Test). |
| S4 | `site.url` is not configured for `@nuxtjs/sitemap` in `nuxt.config.ts`. | The sitemap depends on environment variables/auto-detection; risk of wrong URLs. | Medium | Define `site: { url: 'https://hermanospelaez.com' }`. | Resolved: `site.url` configured (apex). |
| S5 | `og:image`/favicon: only `favicon.ico`; no `apple-touch-icon` or manifest. | Incomplete icons on mobile devices. | Low | Add icons. | Pending: there is still only `favicon.ico`; no `apple-touch-icon` or manifest was created (it needs a square brand icon that is not in the repo; `logo.svg` is not square). Low priority. |

## Performance (Lighthouse)

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | The LCP element is the hero's `logo.svg` (26 KB, `h-72`), with no `fetchpriority`/preload; mobile LCP 19.0 s, desktop 5.2 s. | Main cause of the 67/76 Performance score. | High | Prioritize the logo (preload/`fetchpriority="high"`), reduce/optimize the SVG; the background image already has `fetchpriority`, but the logo does not. | Partial (the cause is fixed, the simulated metric is still high): `fetchpriority="high"` on `logo.svg` (the real LCP element of the hero) with `width`/`height`; removed `fetchpriority` from `hero-bg.webp` (covered by the gradient, it competed for bandwidth with the logo). Measured in headless Edge, mobile 390 px with throttled network (200 KB/s, 150 ms): LCP 1.5 s on `logo.svg`. Official Lighthouse on the preview (median of 3): simulated LCP 12.8 s mobile (previously 19.0 s) and 4.6 s desktop (previously 5.2 s), with the same LCP element (`logo.svg` on mobile, `h1` on desktop); the observed (non-simulated) LCP was ~0.9 s. Partial improvement: the simulated LCP is still "poor" (see "Before/after comparison"). |
| R2 | Images without `width`/`height` (client logos, workshop, founder, hero, header); `unsized-images` 0.5. No `loading="lazy"` on below-the-fold images. Lighthouse estimates 454 KiB of savings (improper size) and 60 KiB offscreen. Current CLS 0. | Risk of future CLS and unnecessary bytes. | Medium | Add dimensions, `loading="lazy"`, `decoding="async"`; consider `@nuxt/image` and responsive variants (~1.2 MB of webp in `public/images`). | Resolved: `width`/`height` on all `<img>` (hero, header, workshop, founder, client logos; the logo dimensions live in `app/data/clients.ts`), `loading="lazy"` + `decoding="async"` below the fold. Recompressed with sharp: `alfonsoPelaez`/`taller-3`/`taller-4` from 1920 to 960 px (172/48/86 KB to 41/34/20 KB), client logos to 480 px max (`laloca` 49 to 14 KB, etc.). CLS measured 0 on mobile and desktop, with no unsized images. `taller-1`, `taller-2` and `gepetto-made-me-victor-pelaez` (renamed to an ASCII-only name) are not used on the site and were not touched. `@nuxt/image` was not adopted. |
| R3 | Unused JS (~40 KiB) and render-blocking resources (80-150 ms). | Minor. | Low | Review PrimeVue (`unstyled`, no components used) and gtag. | Pending: not touched. PrimeVue is still loaded although no component is used (candidate for removal, see C6); gtag no longer loads without consent (P1). On the Lighthouse preview TBT dropped from 210 to ~153 ms on mobile; it is not attributed to any specific change. |

## Accessibility

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Insufficient contrast (4.17:1, `text-neutral-500` #737373 on #0a0a0a, e.g. the "Teléfono" label in Contact). | Fails WCAG AA. | Medium | Raise to `neutral-400`. | Resolved: the "Teléfono", "Email" and "Horario de atención" labels use `text-neutral-400` (#a3a3a3 on #0a0a0a, about 7.6:1). |
| A2 | Client images have a correct `alt`, but the carousel duplicates the logos (loop 2 repeats the `alt`). | Screen readers read each logo twice. | Low | Mark the second loop `aria-hidden="true"` / `alt=""`. | Resolved: loop 2 of the carousel has `aria-hidden="true"` and `alt=""`. |
| A3 | Cookie banner without `role`/`aria-live` or focus management; the mobile/dropdown menu needs a keyboard review. | Assistive navigation could be better. | Low | Review with keyboard and screen reader. | Partial: the banner has `role="dialog"` and `aria-label`. Mobile menu: `role="dialog"`/`aria-modal`, `aria-expanded` on the hamburger button, focus moves to the close button on open, Escape closes it and returns focus; visible focus indicator (`focus-visible`, previously `focus:outline-none` with no alternative). Tested with keyboard in headless Edge. No focus trap, and the banner was not reviewed with a screen reader. |

## Security and privacy (GDPR)

| ID | Problem | Impact | Severity | Decision | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | **The global banner (`CookieBanner.vue`) never calls `gtag('consent','update')`** (it only has a `TODO`); the update to `granted` only happens in `cookies.vue`. Whoever accepts in the banner does not enable analytics until they visit `/cookies` and reload. | Ineffective consent and broken measurement; mismatch between what is stored and what is sent to Google. | High | Centralize in `useCookieConsent`: apply the consent on accept and on load. | Resolved: accepting calls `initialize()` and `gtag('consent','update',{analytics_storage:'granted'})`; it is reapplied on every load. `initMode: "manual"` in `nuxt.config.ts`: without consent `gtag.js` is not loaded. |
| P2 | The banner claims to use cookies for "personalized advertising", but `cookies.vue` only declares technical and analytics cookies, and the consent also grants `ad_storage`, `ad_user_data` and `ad_personalization`. | Information given to the user is inconsistent with the actual processing (GDPR/LSSI). | High | Grant only `analytics_storage` (or declare advertising); align the texts. | Resolved: only `analytics_storage` is granted; `ad_*` remain `denied`. Banner and `/cookies` texts adjusted (technical + analytics only, no advertising). |
| P3 | `cookies.vue` refers to a "cookie settings panel" that does not exist; there is no way to revoke or change the decision once saved (other than clearing `localStorage`). In addition, `cookies.vue` includes its own banner. | Fails the ease-of-revocation requirement. | High | Add a "Configurar cookies" link in the footer and in `/cookies`. | Resolved: "Configurar cookies" button in the footer and in `/cookies` that reopens the banner (change/revoke); reject and accept use the same button style. |
| P4 | The privacy policy does not mention Google Analytics or processors/transfers; truncated address ("Calle Juan de la Plz."). The legal notice and the JSON-LD write "Calle Juan de la Plaza 1". | Incomplete and inconsistent legal information. | Medium | Review the texts with the client and unify the address. | Partial: the privacy address is unified with the legal notice; added section 5 (Google Analytics, transfers to Google LLC) to the privacy policy. Pending owner review: legal texts (not legal advice), exact cookie duration, legal basis and the truncated address. |
| P5 | No security headers (HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`) in production; Lighthouse: "No CSP found in enforcement mode". | Best practices 82/81; clickjacking/XSS surface. | Medium | Define them in `public/_headers` (CSP compatible with gtag). | Resolved: `public/_headers` applies CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` (not `X-Frame-Options`: `frame-ancestors 'none'` in the CSP covers it). Measured on the preview: Best practices 100 on mobile and desktop (previously 82/81) and 0 CSP violations in the console before and after accepting cookies. Limitation: the preview has no GA ID, so real gtag was not tested under the CSP. |
| P6 | Cloudflare script `/cdn-cgi/challenge-platform/.../main.js` active in production, which produces deprecated-API warnings (`deprecations`: FencedFrame, `StorageType.persistent`) in Lighthouse. | Costs Best practices points; unrelated to the repo's code. | Low | Decide whether to disable Bot Fight / JS detections in Cloudflare. | Pending from the owner: the `challenge-platform` script belongs to Cloudflare (Bot Fight / JS detections). It does not appear on the preview and Best practices scored 100; in production it may still cost points. Decide in the dashboard whether to disable it. |
| P7 | `NUXT_PUBLIC_GTAG_ID` is only injected in the Pages workflow (GitHub secret); on Cloudflare it must be in the build variables, and there is no `.env.example` (`.gitignore` already accounts for it). | Risk of deploying without analytics without noticing. | Medium | Document the variable and add `.env.example`. | Partial: the README documents `NUXT_PUBLIC_GTAG_ID` for local use; no `.env.example` was created. Pending from the owner: define `NUXT_PUBLIC_GTAG_ID` in the Cloudflare build variables (Production), or production will be deployed without analytics (the preview already shows `Missing Google tag ID`). |

## Headers, cache and canonical domain

- Canonical domain: apex `https://hermanospelaez.com` (robots.txt, sitemap via `site.url` in `nuxt.config.ts` and JSON-LD in `app/app.vue`).
- `public/_headers` (copied to `.output/public`) defines CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, immutable cache for `/_nuxt/*` and revalidation for HTML.
- The CSP uses `'unsafe-inline'` for scripts/styles because Nuxt's SSG injects inline scripts without a nonce; it only allows the Google Tag Manager/Analytics hosts that gtag needs.
- Verification after deploying: `curl -sI https://hermanospelaez.com/ | grep -iE "content-security|strict-transport|nosniff|referrer|permissions|cache-control"` and `curl -sI https://hermanospelaez.com/_nuxt/<file>.js`; or securityheaders.com.

**Needs owner:** create in Cloudflare (domain `hermanospelaez.com` → Rules → Redirect Rules) the rule `www.hermanospelaez.com/*` → `https://hermanospelaez.com/${1}`, 301, preserving the query string; the `www` DNS record must be proxied (orange).

## Consent verification

Tested with `npm run generate` (`NUXT_PUBLIC_GTAG_ID=G-TEST000000`), a local static server and headless Edge (playwright-core), watching network requests:

- No choice: banner visible, 0 requests to Google (neither `gtag/js` nor `collect`).
- Reject: 0 requests, `rejected` choice persisted; after reloading the banner does not reappear and there are still no requests.
- Accept: `gtag/js?id=G-TEST000000` is loaded and `collect` is sent; it persists after reloading.
- The footer's "Configurar cookies" reopens the banner. Withdrawing consent after accepting sends a `consent update` with `analytics_storage: denied` (not verified on the network; an already installed `_ga` cookie is not deleted until the browser is cleared).
- Needs owner/legal advisor review: banner, cookies and privacy texts; if advertising is used later it will have to be declared and `ad_*` granted.

## Image and accessibility verification

Tested with `npm run generate`, a local static server and headless Edge (playwright-core, `channel: 'msedge'`), with axe-core 4.x (wcag2a/2aa/21aa and best-practice rules) on the home page:

- Mobile (390 px): CLS 0; LCP `logo.svg`; axe with no violations. A single `h1`; correct h1, h2, h3 hierarchy on the home page.
- Desktop (1350 px): CLS 0; LCP on the `h1`; axe only `landmark-unique` (moderate: two `nav` elements without a distinct label). Pending, not critical.
- The official Lighthouse was not run; the LCP figures are with an emulated network (CDP), not directly comparable with the baseline.

## CSP verification on the preview

Home page of the branch preview with headless Edge (playwright-core, `channel: 'msedge'`), accepting the banner with a test: 0 CSP violations (`Refused to ...`) in the console before accepting, after accepting and after reloading. Limitation: `NUXT_PUBLIC_GTAG_ID` is empty on the preview (`[nuxt-gtag] Missing Google tag ID`), so gtag is not loaded and it could not be tested that the Google hosts allowed in the CSP are enough for real analytics. Details in [`docs/lighthouse/after/README.md`](./lighthouse/after/README.md).

## Before/after comparison

Before: production (`hermanospelaez.com`), 2026-11-23. After: branch preview, median of 3 runs, same tools and conditions (Lighthouse 12.8.2, headless Edge, mobile and `--preset=desktop`). Reports in [`before/`](./lighthouse/before/README.md) and [`after/`](./lighthouse/after/README.md).

| Category / metric | Mobile before | Mobile after | Desktop before | Desktop after |
| :--- | :--- | :--- | :--- | :--- |
| Performance | 67 | 70 | 76 | 77 |
| Accessibility | 95 | 100 | 95 | 100 |
| Best practices | 82 | 100 | 81 | 100 |
| SEO | 92 | 69 (*) | 92 | 69 (*) |
| LCP | 19.0 s | 12.8 s | 5.2 s | 4.6 s |
| CLS | 0 | 0 | 0 | 0 |
| TBT | 210 ms | 153 ms | 10 ms | 0 ms |
| FCP | 2.5 s | 2.4 s | 0.7 s | 0.7 s |
| Speed Index | 3.5 s | 2.7 s | 1.2 s | 1.1 s |
| Transferred size | 1.35 MiB | 1.19 MiB | 1.35 MiB | 1.21 MiB |

(*) Preview artifact, not a regression: `workers.dev` responds with `X-Robots-Tag: noindex`, which makes `is-crawlable` fail. In production that audit passed and only Cloudflare's `robots.txt` failed (D5). The real SEO score must be re-measured in production after the merge.

Interpretation:

- Clear improvements: Accessibility (95 to 100, contrast and `aria-hidden` on the duplicated logos) and Best practices (82/81 to 100, security headers and CSP; the preview also does not show Cloudflare's `challenge-platform` script, which in production may still cost points). Weight drops ~12-14 % thanks to the recompressed images.
- Performance improves little: +3 on mobile and +1 on desktop, within the noise (the 3 runs range from 69 to 71 on mobile and from 73 to 78 on desktop). A "green" mobile score was not reached.
- LCP: drops in the median (19.0 to 12.8 s mobile; 5.2 to 4.6 s desktop), but is still very far from the 2.5 s target and varies a lot between runs (12.8 to 18.6 s mobile, 4.4 to 9.4 s desktop). The observed LCP without simulation is ~0.9 s in all runs, both before (1.1 s) and after; the gap with the simulated one suggests that Lighthouse's simulated LCP (which models the request tree on a slow network) is dominated by the element's load/render delay and was not solved with `fetchpriority` and dimensions. It was not investigated further; it is the next step if Performance is to be raised (remove PrimeVue, reduce initial JS, optimize the 26 KB SVG).
- CLS was already 0 and stays that way; TBT and FCP improve marginally; there are no changes attributable with certainty because of the noise between runs and because the environments differ (production vs preview).
- To re-measure in production after the merge: SEO, Best practices (Cloudflare script) and the real effect of caching.
