# Lighthouse "before" (nothing changed)

Measurement of the production site **https://hermanospelaez.com/** on 2026-11-23, with Lighthouse 12.8.2 (`npx lighthouse@12`), headless Microsoft Edge, default simulated network and CPU.

| Category / metric | Mobile | Desktop |
| :--- | :--- | :--- |
| Performance | 67 | 76 |
| Accessibility | 95 | 95 |
| Best practices | 82 | 81 |
| SEO | 92 | 92 |
| FCP | 2.5 s | 0.7 s |
| LCP | 19.0 s | 5.2 s |
| TBT | 210 ms | 10 ms |
| CLS | 0 | 0 |
| Speed Index | 3.5 s | 1.2 s |

LCP element in both cases: the hero's `<img src="/images/logo.svg">` (no `fetchpriority`).

Files: the full reports (`*.report.json|html`) are not versioned (they are in `.gitignore`); generate them locally with the commands below and open the `.html`, which includes the final screenshot and the timeline, in a browser. Measuring the current production site again will not necessarily match the figures in this table.

Reproduce:

```bash
npx lighthouse@12 https://hermanospelaez.com --output=json --output=html --output-path=docs/lighthouse/before/mobile
npx lighthouse@12 https://hermanospelaez.com --preset=desktop --output=json --output=html --output-path=docs/lighthouse/before/desktop
```
