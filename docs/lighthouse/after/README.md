# Lighthouse "after"

Measurement of the **branch preview** (not production) on 2026-11-23, with the same tools and conditions as the "before": Lighthouse 12.8.2 (`npx lighthouse@12`), headless Microsoft Edge 158, default simulated network and CPU, a single URL.

**Measured URL:** `<preview-url>` (Cloudflare Workers preview of the `epic/hnos-pelaez-revision-tecnica` branch, with `_headers` applied; verified with `curl -I`: 200 and `content-security-policy` present).

## Caveat: this is a preview, not production

- Production (`hermanospelaez.com`) does not have these changes yet; the "before" is production and the "after" is the preview, so the comparison is not 1:1 in terms of environment.
- Production's `robots.txt` is modified by Cloudflare (Content-Signal, which Lighthouse flags as an unknown directive); the preview's is not. The `www` to apex rule also does not apply to `workers.dev`.
- The preview responds with `X-Robots-Tag: noindex` (added by Cloudflare to `workers.dev`). That is why the `is-crawlable` audit fails and **SEO scores 69 on the preview**; it is not a code regression (the "before" had 92 and the only failing audit was robots.txt). The real SEO score must be re-measured in production after the merge.

## Results (median of 3 runs per device)

| Category / metric | Mobile | Desktop |
| :--- | :--- | :--- |
| Performance | 70 | 77 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO (affected by the preview's `noindex`) | 69 | 69 |
| FCP | 2.4 s | 0.7 s |
| LCP (simulated) | 12.8 s | 4.6 s |
| TBT | 153 ms | 0 ms |
| CLS | 0 | 0 |
| Speed Index | 2.7 s | 1.1 s |
| Transferred size | 1.19 MiB (1,250,461 B) | 1.21 MiB (1,268,912 B) |

Individual runs (Performance / LCP): mobile 71 / 12.8 s, 69 / 18.6 s, 70 / 12.8 s; desktop 78 / 4.4 s, 73 / 9.4 s, 77 / 4.6 s. The simulated LCP varies notably between runs.

Files: the full reports (`*.report.json|html`) are not versioned (they are in `.gitignore`); generate them locally with the commands under [Reproduce](#reproduce) and open the `.html` in a browser. Each command makes a single run: the table shows the median of 3 per device. Comparison and interpretation in [`docs/audit.md`](../../audit.md#beforeafter-comparison).

## Reproduce

```bash
export CHROME_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
U="<preview-url>"   # replace with the URL of the preview to measure
npx lighthouse@12 $U --chrome-flags="--headless=new" --output=json --output=html --output-path=docs/lighthouse/after/mobile
npx lighthouse@12 $U --preset=desktop --chrome-flags="--headless=new" --output=json --output=html --output-path=docs/lighthouse/after/desktop
```

(The "before" did not set `CHROME_PATH` or flags; here Edge and `--headless=new` are stated explicitly so the run is reproducible. The measurements use the same default network/CPU values.)

## CSP check (headless Edge, playwright-core, `channel: 'msedge'`)

Preview home page, cookie banner accepted with a test:

- Before accepting: console with only an Edge `info` (deferred image loading) and a `[PrimeUI] PrimeUI license is not configured` warning. **0 CSP violations** (`Refused to ...`).
- After accepting the banner (and after reloading): **0 CSP violations**. The only new message: `[nuxt-gtag] Missing Google tag ID`.
- Limitation: `NUXT_PUBLIC_GTAG_ID` is empty on the preview, so gtag is not loaded and the preview cannot prove that `googletagmanager.com`/`google-analytics.com` actually fit in the CSP. That part had only been tested locally with a test ID (see the "Consent verification" section in `docs/audit.md`, without the CSP applied). Pending: check it in production after configuring the variable.
