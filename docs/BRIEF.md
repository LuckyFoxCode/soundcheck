# SOUNDCHECK — Project Brief & Technical Specification

> Product and engineering specification for `SOUNDCHECK // STUDIO BOOKING`.

---

## 1. Context & Goal

- **Name:** `SOUNDCHECK` _(UI header: `SOUNDCHECK // STUDIO BOOKING`)_
- **Concept Brand & Location:** Fictional flagship podcast & audio studio in **Arts District, Los Angeles, CA** (`America/Los_Angeles`, PT; daily schedule `09:00–22:00 PT`, USD pricing). All rooms share one physical gear stockroom — matching the single `totalStock` model in `server/db/schema.ts`. The UI reads as a live studio product, while `README.md` (and a subtle footer note) clearly frames it as a portfolio concept product with simulated inventory.
- **Goal:** Flagship GitHub portfolio project demonstrating solid mid-level engineering judgment.
  - **For recruiters / hiring managers:** Within 10 seconds on the live demo, it reads as an original, carefully crafted product rather than a generic Booking/Airbnb clone.
  - **For engineers / tech leads:** Strict layered architecture, pure tested domain logic, transactional database writes, CI/CD, accessibility (a11y), and a strong `README.md` explaining engineering trade-offs.
- **Role in the author's portfolio (`LuckyFoxCode`):**
  - `portfolio` — showcase, content, i18n, SSR/prerendering.
  - `fox-sphere-nuxt` — Twitch platform and gamification.
  - `soundcheck` — complex booking domain logic, tactile hardware Swiss Grid UI, procedural Web Audio SFX, Client/Owner roles, Drizzle + Turso, Vitest + Playwright.
- **Delivery format:** 4 incremental phases (focused, polished MVP — advance by understanding and verified slices, not calendar deadlines).

---

## 2. Product Concept & Core Features

**Niche:** Hourly booking platform for a flagship LA podcast and audio studio (`Arts District, Los Angeles, CA`) with an interactive timeline, studio gear setup builder, and realistic pre-seeded schedules (avoiding generic placeholder data).

### 2.1. Client Mode (`CLIENT`)

1. **Studio Catalog:** 3–4 detailed rooms (e.g., _Vocal Booth A_, _Podcast Lab B_, _Video-Podcast Suite C_) with URL-synced filters.
2. **Interactive Timeline (`drag-to-select`):**
   - Select a time range by mouse/touch drag **and keyboard** (`ArrowLeft` / `ArrowRight`, `Shift + Arrow` to extend selection).
   - Automatic **turnaround buffer** between bookings (30 minutes) and visual prevention of overlaps with booked or maintenance-blocked slots.
3. **Setup Builder (`Gear Rack / Patchbay`):**
   - Add equipment and services to a booking (Shure SM7B / Neumann U87 mics, 4K cameras, lighting, audio engineer).
   - Real-time stock awareness and reactive total estimate recalculation.
4. **Shareable Setup & Call Sheet:**
   - **Share Setup** button encodes the selected studio, date, time slot, and gear list into URL query parameters.
   - After booking confirmation, renders a **Call Sheet / Booking Pass** styled like a studio production sheet with a QR code and clean print layout (`@media print`).

### 2.2. Studio Owner Mode (`STUDIO OWNER`)

- `[CLIENT | OWNER]` mode switcher directly in the app header — no login barrier so recruiters and engineers can inspect both sides of the product in one click.
- **Owner capabilities:**
  - Live schedule board across all rooms.
  - Block time slots for maintenance (immediately reflected on the client timeline).
  - Manage booking statuses, gear stock, and pricing.

### 2.3. Tactile Feedback & Audio

- `[SFX: OFF/ON]` toggle in the header _(defaults to `OFF`)_ — procedural synthesis of soft mechanical clicks, toggle snaps, and relay sounds via pure **Web Audio API** (zero MP3 assets).
- Mechanical micro-animations (no bouncy SaaS transitions) + full `prefers-reduced-motion` support.

---

## 3. Design System: Refined Tactile Studio (Dual-Theme)

**Visual references:** Apple / Linear anodized layering + Universal Audio / Braun tactile controls.

### Principles

- **Calibrated Depth (65/35 rule):** 65% clean layered matte surfaces with `1px` precision hairlines and subtle top-edge light catches (`inset 0 1px 0`); 35% true tactile depth reserved for interactive controls (recessed toggle wells, rotary dial, segmented role pill, jewel LED pips). No muddy full-page neumorphism.
- **Dual Themes (SSR-safe `useCookie`):**
  - **Dark Obsidian (`dark`, default):** Deep graphite aluminum surfaces (`#0f1013` → `#16181d` → `#1d2027`).
  - **Soft Light (`light`):** Warm anodized silver surfaces (`#f2f2ef` → `#ffffff` → `#f8f8f6`).
- **Geometry:** Soft rounded radii (`16px` panels, `10px` controls, `8px` timeline slots, `9999px` pills, toggles, and LED indicators).
- **Accent & Semantics:** `Studio Orange` (`#ff5b1f` dark / `#ff5514` light) strictly for primary actions, active selections, and Owner mode — keeping emerald green (`Available`), amber (`30m Buffer / Maintenance`), and red (`Booked / Error`) unambiguous.
- **Typography:**
  - `Inter Variable` for headings, navigation, body copy, and UI labels.
  - `JetBrains Mono Variable` + `font-variant-numeric: tabular-nums` strictly for times, prices, counters, and call sheet codes.
- **Accessibility (a11y):** Full keyboard navigation (including `ArrowLeft`/`ArrowRight` and `Shift+Arrow` on the timeline), visible focus rings, proper ARIA roles, WCAG AA+ contrast verified across both themes, and full `prefers-reduced-motion` support.

### Planned Multi-Page Routes

- `/` — Studio showcase landing page (studio photography, live room status, primary CTA).
- `/studios` — Filterable studio catalog (format, capacity, hourly rate).
- `/studios/[slug]` — Room detail view (gallery, acoustic specs, included gear, daily schedule preview).
- `/book` — Interactive booking workspace (`drag-to-select` timeline, modular gear patchbay, reactive estimate, shareable URL).
- `/pass/[id]` — Production Call Sheet / Booking Pass with QR code and `@media print` layout.
- `/owner` — Studio Owner console (multi-room schedule board, maintenance blocks, booking statuses, gear stock).

### Base Design Tokens (`app/assets/css/tokens.css`)

```css
:root,
[data-theme='dark'] {
  /* Surfaces — Dark Obsidian */
  --bg-canvas: #0f1013;
  --bg-panel: #16181d;
  --bg-elevated: #1d2027;
  --bg-recessed: #0c0d10;

  /* Precision hairlines */
  --border-subtle: rgba(255, 255, 255, 0.075);
  --border-default: rgba(255, 255, 255, 0.13);
  --border-strong: rgba(255, 255, 255, 0.24);

  /* Typography */
  --text-primary: #f2f3f5;
  --text-secondary: #a1a6b3;
  --text-muted: #848a98;

  /* Studio Orange & LED accents */
  --accent-signal: #ff5b1f;
  --led-ok: #4ade80;
  --led-warn: #fbbf24;
  --led-busy: #dc2626;
}
```

---

## 4. Tech Stack

| Layer                    | Technologies                                                                                                 | Rationale                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **Frontend**             | Nuxt 4, Vue 3 (`<script setup>`), TypeScript (`strict`), Pinia, Tailwind CSS v4                              | Modern fullstack Vue stack, SSR/SEO, strict typing                           |
| **Backend**              | Nuxt Nitro server routes                                                                                     | Single fullstack contract without a separate backend server                  |
| **Database**             | **Drizzle ORM + Turso (libSQL)**                                                                             | No free-tier sleep (unlike Supabase), lightweight TS-first SQL, transactions |
| **Validation**           | **Zod** (+ `drizzle-zod`)                                                                                    | Shared validation schemas for client and Nitro API                           |
| **Linting & Formatting** | `@nuxt/eslint` (Flat Config + `eslint-plugin-vuejs-accessibility`) + **Prettier** (`eslint-config-prettier`) | Consistent code style and automated a11y checks                              |
| **Testing**              | **Vitest** (unit) + **Playwright** (E2E)                                                                     | High coverage on domain logic + end-to-end booking verification              |
| **CI/CD & Deploy**       | GitHub Actions (`lint`, `typecheck`, `test`, `build`) + Vercel / Cloudflare                                  | Production-grade engineering workflow                                        |

---

## 5. Project Architecture (Strict Layer Architecture)

```text
soundcheck/
├── shared/                     # 0 dependencies on Nuxt, Vue, or DB (100% testable in Vitest)
│   ├── domain/                 # pure logic: slot conflicts, buffers, pricing, URL serialization
│   ├── schemas/                # Zod schemas (single client ↔ server contract)
│   └── types/                  # shared TypeScript types
│
├── server/                     # Nitro API + Drizzle + Turso
│   ├── db/                     # schema.ts, migrations/, seed.ts, client.ts
│   ├── services/               # transactional booking (race-condition safe), gear stock
│   └── api/                    # thin handlers: validate (shared/schemas) → call service
│
├── app/                        # Client / SSR layer
│   ├── assets/css/             # tokens.css (Swiss Grid), main.css
│   ├── components/
│   │   ├── ui/                 # base hardware primitives (button, toggle, LED, panel)
│   │   ├── booking/            # Timeline, GearRack, CallSheetPass
│   │   └── owner/              # ScheduleBoard, MaintenanceBlock, GearManager
│   ├── composables/            # useAudioSfx, useTimelineDrag, useRoleMode, useSetupUrlSync
│   ├── stores/                 # Pinia (setup draft, active role)
│   └── pages/                  # thin composer pages
│
└── tests/
    ├── unit/                   # Vitest (shared/domain + composables)
    └── e2e/                    # Playwright (booking flow, slot conflict, Owner mode)
```

### Architectural Rules

1. **`shared/` is completely isolated** — no imports from `vue`, `nuxt`, `#imports`, or `drizzle-orm`.
2. **No complex business logic in `.vue` or `server/api/`** — slot math and pricing live in `shared/domain/`; DB operations live in `server/services/`.
3. **Double-booking protection** — overlap checks and booking creation run inside a server-side transaction.
4. **Showcase README** — live demo link, GIF walkthrough, architecture diagram, and an _Engineering Decisions / Trade-offs_ section (why Turso, how the Web Audio synth works, how race conditions are prevented).

---

## 6. Phased Implementation Plan

> Work in small, reviewable slices (1–3 files / ~80–200 lines per step). Move to the next slice only after reading the diff, asking questions, and confirming verification passes.

1. **Phase 1 — Foundation & Design System:**
   - Initialize Nuxt 4 + Tailwind v4 + ESLint/Prettier + Vitest + GitHub Actions CI.
   - Set up project AI rules (adapted from `LuckyFoxCode/portfolio` and `LuckyFoxCode/fox-sphere-nuxt`).
   - Drizzle schema + libSQL/Turso setup (local `file:data/dev.db` for dev) + `seed.ts`.
   - Design tokens, base `ui/` primitives, `useAudioSfx` (Web Audio API), and `[CLIENT | OWNER]` switcher.
2. **Phase 2 — Booking Core:**
   - Studio catalog and URL-synced filters.
   - `shared/domain/` (slot conflicts, 30-min turnaround buffer, pricing calculator) + Vitest unit tests.
   - Interactive `drag-to-select` timeline (mouse + keyboard) and `GearRack`.
3. **Phase 3 — Fullstack & Owner Mode:**
   - Nitro API + `server/services/` with transactional double-booking protection.
   - Shareable setup URL + `CallSheetPass` with QR code and `@media print`.
   - `Studio Owner` mode (schedule board, maintenance slot blocking, gear management).
4. **Phase 4 — Polish & Packaging:**
   - Playwright E2E tests.
   - Accessibility audit, `prefers-reduced-motion`, Lighthouse.
   - Deployment and flagship `README.md`.
   - _Post-MVP (V2) ideas:_ Multi-city US studio network (per-location gear stock via `location_id` and per-studio IANA timezones).
