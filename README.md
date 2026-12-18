# Digital Calculator Pro

A local-first, offline-ready **3D Neumorphic Digital Calculator Pro** built with React 19, TypeScript, Vite 8, Tailwind CSS v4, and Capacitor (Android).

## Key Features
- **Standard & Scientific Calculator:** Precedence-aware math engine with DEG/RAD trigonometry, memory (`MC`, `MR`, `M+`, `M-`), decimal precision, and international/Indian number grouping.
- **Financial Suite:** GST, EMI, SIP & SIP Delay Cost, Salary, Discount, Profit & Loss, Simple/Compound Interest, Percentage, and Tax calculators.
- **Unit & Live Currency Converter:** Length, Weight, Area (with configurable Bigha), Volume (US/UK distinction), Temperature, Speed, Digital Storage (SI/IEC), and live exchange rates with caching, retries, circuit breaker, and offline/manual fallback.
- **Date & Age Tools:** Exact age calculation, date differences, and add/subtract date math.
- **History Management:** Persistent on-device calculation & conversion history with search debouncing, idempotency deduplication, UTC/timezone metadata, and CSV/JSON export.
- **Themes & Languages:** Light, Dark, System, and toggleable 3D Rainbow canvas with English / Hindi UI labels.
- **Reliability & Performance:** Lazy-loaded routes and modals, vendor chunk splitting, optimized WebP branding, error boundaries with friendly fallback UI, on-device health checks, structured ring-buffer logs, and local feature flags / Safe Mode kill switch.

## Privacy (Zero User Data Collection)
This project has **no backend server, no cloud database, no login system, and no owner-side analytics server**.
- All calculations, history, settings, logs, and preferences stay strictly on the user's own device (`IndexedDB` / `localStorage`).
- The only external network calls are:
  - `open.er-api.com` — live currency exchange rates (sends only base currency code).
  - `fonts.googleapis.com` — web typography.
  - Google AdMob SDK (Android native builds only; bottom banner supported on Basic Calculator, Finance, Converter, and Date & Age; strictly disabled on Scientific, History, and Settings).
- A standalone hosted Privacy Policy page is included at `/privacy.html` (ready for Google Play Console).

## Scripts
```bash
npm run dev      # Start local dev server
npm run build    # Production build + PWA service worker
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run test     # Run automated unit tests (Vitest)
```

## Android / Play Store Notes
- Package ID: `com.digitalcalculatorpro.app` (`capacitor.config.json`)
- App Name: `Digital Calculator Pro`
- **Important for Play Store releases:** Never publish using the repo's debug signing key (`scripts/apk-debug-key.pem`). Always generate and store a private release keystore outside the repository (e.g., in CI/CD secrets).
