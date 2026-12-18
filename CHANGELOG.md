# Changelog

All notable changes to **Digital Calculator Pro** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-14

### Added
- Standard & Scientific calculator engine with precedence handling, DEG/RAD trigonometry, memory (`MC`, `MR`, `M+`, `M-`), decimal precision, and international/Indian number grouping.
- Financial Suite: GST, EMI (with amortization schedule), SIP, SIP Delay Cost, Salary, Discount, Profit & Loss, Simple/Compound Interest, Percentage, and Tax calculators.
- Universal Unit Converter (Length, Weight, Area, Volume US/UK, Temperature, Speed, Digital Storage SI/IEC) and Live Currency Converter with caching, retries with exponential backoff, 3-state circuit breaker, and offline/manual rate fallbacks.
- Date & Age tools with strict calendar and year-range validation (`1900–2200`).
- Local-first calculation & conversion history with UTC/timezone timestamps, debounced search, duplicate-save idempotency, JSON/CSV import & export, and 2 MB / 5,000-record import limits.
- Standalone Privacy Policy page (`/privacy.html`) plus in-app Privacy Policy, Terms of Use, and Keyboard Shortcuts dialogs.
- Hidden PIN-protected Admin Console with **PBKDF2 (120,000 iterations + random salt)** hashing, brute-force lockout, **5-minute inactivity auto-lock**, on-device Health Checks, structured ring-buffer logs, and local Feature Flags / Safe Mode kill switch.
- Automated Vitest unit test suite (`npm test`), GitHub Actions CI workflow (`.github/workflows/ci.yml`), and weekly Dependabot updates (`.github/dependabot.yml`).
- Strict `Content-Security-Policy` meta tag (`script-src 'self'`) for XSS hardening.
- Environment-aware Dev vs Prod default for AdMob Test Mode via `VITE_ADMOB_TEST_MODE`.

### Changed
- Optimized app branding logo from a 2.1 MB PNG to a 33 KB WebP asset and excluded unused master/APK files from PWA precache.
- Lazy-loaded secondary screens and modals and added vendor chunk splitting (`react-vendor`, `icons-vendor`) so all production chunks stay under 500 kB.
- Updated Android package ID to `com.digitalcalculatorpro.app` and app name to `Digital Calculator Pro`.
- Made 3D Rainbow background freely toggleable alongside Simple (Light/Dark) theme without timed locks.

### Removed
- Removed unused dependencies (`xlsx`, `@google/genai`, `express`, `jsqr`, `jszip`, `motion`, `pdf-lib`, `tesseract.js`, `@types/express`).
- Removed unused QR Center, 24-hour rainbow reward modal/timers, and unimplemented Image/PDF/OCR ad zone slots.
