# Portfolio — performance & polish follow-ups

Notes from Lighthouse (prod audit) and local review. Font work is done locally; deploy when ready so prod catches up.

## Done (local — needs deploy)

- Google Fonts + Remixicon CDN removed from `apps/web/app/layout.tsx`
- All site fonts via `next/font/google` (limited weights/subsets; ecosystem fonts `preload: false`)
- Remixicon → `lucide-react` in ecosystem showcase
- `ecosystem-cards.css` mapped to CSS font variables

Expected: fonts drop from ~662KB / render-blocking CDN to self-hosted next/font (~590KB total / ~109KB preload).

## Worth fixing next

### 1. Color contrast (a11y)

- Terminal muted labels use `text-white/30` (`[LOADED]` / `[SYNCED]`) — fails WCAG contrast
- Bump opacity (e.g. `/50`–`/60`) or a dedicated muted token that still passes on dark bg

### 2. Bluewhite logo image

- `bluewhite_official.png` served ~247×247 for ~56×56 display
- Resize / export WebP (or use existing SVG if suitable) — ~6KB transfer savings, sharper at size

### 3. Security headers (server / Coolify)

Prod missing or weak:

- `Content-Security-Policy`
- `Strict-Transport-Security`
- `X-Frame-Options` / `frame-ancestors`
- `Cross-Origin-Opener-Policy` (optional)

Configure on Nginx / Coolify proxy, not only in Next if edge terminates TLS.

## Lower priority / optional

| Item | Notes |
|------|--------|
| Unused JS chunks | Chunks ~173 / ~255 (framer-motion etc.) — trim only if easy; dynamic import risk |
| Legacy JS polyfills | ~11KB in Next chunk — often framework-side; low ROI |
| Forced reflow | Page JS layout thrash — profile before changing |
| Non-composited animations | Height on Lyraz bars; `text-shadow` Najva; `filter` Fanus flame — prefer transform/opacity where possible |
| TTFB ~238ms | Acceptable; CDN / edge cache if needed later |

## TypeScript deprecations (`apps/web/tsconfig.json`) — done

- `target`: `es5` → `ES2017`
- `moduleResolution`: `node` → `bundler`

## Out of scope / noise

- Browser extension scripts in Lighthouse traces — ignore
- Deploy of font fix — only when explicitly requested
