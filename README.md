# Damien Teo — Personal Portfolio & Web Apps

Personal portfolio and multi-tool web application built with **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**, deployed at **[damienteo.com](https://www.damienteo.com)** with full English (`/en`) and Japanese (`/jp`) localization via `next-intl`.

---

## Features

- **About (`/en`, `/jp`, `/en/about`, `/jp/about`):** Profile, background, and contact links.
- **Portfolio (`/en/portfolio`, `/jp/portfolio`):** Case-study showcase (Mashiko Pottery, Payments Agreement, Thunderdome, Budget Planner, Fireman Game) with responsive AVIF/WebP `next/image` optimization.
- **Daily Checks (`/en/daily-checks`, `/jp/daily-checks`):** Live market & weather dashboard featuring Shinjuku weather (OpenWeatherMap), S&P 500 (Yahoo Finance with FRED fallback), Gold (Gold API with Freegoldprice fallback), Bitcoin (CoinGecko with CoinCap fallback), and Forex (`USD/SGD`, `SGD/JPY`, `USD/JPY` via Frankfurter with CurrencyAPI fallback), interactive Recharts (`PriceLineChart`), edge CDN `Cache-Control`, and client-side timeframe caching.
- **CPF Forecast (`/en/cpf-forecast`, `/jp/cpf-forecast`):** Singapore CPF Ordinary, Special, MediSave, and Retirement Account projection calculator modeling 2026–2027 contribution ceilings, housing loan deductions, and Full Retirement Sum comparisons.
- **Animals (`/en/animals`, `/jp/animals`):** Masonry gallery of H.264 MP4 clips with lazy viewport playback, JPEG posters, `prefers-reduced-motion` controls, and an accessible `<dialog>` lightbox.
- **Blog (`/en/blog`, `/jp/blog`, `/blog/[slug]`, `/blog/login`, `/blog/editor`):**
  - **Public Feed & Articles:** Supabase Postgres + Row-Level Security (`blog_posts`), 5-minute ISR (`createSupabasePublicClient`) with `React.cache` deduplication and on-demand `revalidatePath` on publish/edit/delete.
  - **Authoring & Security:** Supabase Auth with native TOTP Authenticator App 2FA (`aal2` required for `/blog/editor`) and `sanitize-html` sanitization.
  - **Editor & Media:** Lazy-loaded Tiptap WYSIWYG editor, client-side WebP/resize compression (`1600px` max width), and signed **Cloudinary** image upload & automatic cleanup on post deletion (`POST`/`DELETE /api/blog/upload`).
  - **AI Translation:** On-demand English-to-Japanese translation via `@google/genai` (`POST /api/blog/translate`) with dynamic Flash model discovery and per-model timeout fallback.

---

## Tech Stack

- **Framework & Styling:** Next.js 16.4 (`App Router`, `Turbopack`), React 19, TypeScript, Tailwind CSS v4
- **i18n:** `next-intl` (static/SSG locale resolution via `next/root-params`)
- **Backend & Media:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Cloudinary, Google Gemini (`@google/genai`)
- **UI & Charts:** Tiptap, Recharts, `dayjs`, `sanitize-html`
- **Testing & Tooling:** Jest (`ts-jest`), ESLint, Prettier, `@next/bundle-analyzer`, Vercel Speed Insights

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure `.env.local`** with the services you want to enable locally:
   - **Daily Checks APIs:** `OPENWEATHER_API_KEY`, `FRED_API_KEY`, `GOLD_API_KEY`, `CURRENCYAPI_KEY`
   - **Blog (Supabase + Gemini + Cloudinary):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - **Analytics (optional):** `NEXT_PUBLIC_GA_TRACKING_ID`

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Build production bundle (Turbopack) |
| `npm start` | Start production server |
| `npm test` | Run Jest unit test suites |
| `npm run lint` | Run `tsc --noEmit` and ESLint (`--fix`) |
| `npm run prettier-format` | Format TypeScript/TSX files with Prettier |
| `npm run analyze` | Generate Webpack bundle analyzer treemaps |

For bundle and Lighthouse performance notes, see [docs/performance-audit.md](docs/performance-audit.md).

---

## TODOs

- Add tests for FE (Cypress or Playwright) — KIV (lowest priority)
