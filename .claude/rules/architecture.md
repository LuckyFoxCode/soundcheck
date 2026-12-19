---
description: Strict Layer Architecture for SOUNDCHECK, import boundaries, database concurrency, UI/a11y, and Web Audio rules. Read before creating new files.
---

# Project Architecture

## Directory Layout (Strict Layer Architecture)

```text
shared/                     # 0 dependencies on Nuxt, Vue, or DB (100% testable in Vitest)
├── domain/                 # pure logic: slot conflicts, 30m buffer, pricing, URL serialization
├── schemas/                # Zod schemas (single client ↔ server contract)
└── types/                  # shared TypeScript types

server/                     # Nitro API + Drizzle ORM + libSQL / Turso
├── db/                     # schema.ts, migrations/, seed.ts, client.ts
├── services/               # transactional booking (race-condition safe), gear stock, owner ops
└── api/                    # thin handlers: validate (shared/schemas) → call service

app/                        # Nuxt client / SSR layer
├── assets/css/             # tokens.css (Swiss Grid), main.css
├── components/
│   ├── ui/                 # base hardware primitives (button, toggle, LED, panel)
│   ├── booking/            # Timeline, GearRack, CallSheetPass
│   └── owner/              # ScheduleBoard, MaintenanceBlock, GearManager
├── composables/            # useAudioSfx, useTimelineDrag, useRoleMode, useSetupUrlSync
├── stores/                 # Pinia (setup draft, active role)
└── pages/                  # thin composer pages

tests/
├── unit/                   # Vitest (shared/domain, shared/schemas, composables)
└── e2e/                    # Playwright (booking flow, slot conflict, Owner mode)
```

## Import Boundaries

- **`shared/` is completely isolated:** No imports from `vue`, `nuxt`, `#imports`, `drizzle-orm`, `app/`, `server/`, or browser APIs. Only types, Zod schemas, constants, and pure functions. Imported externally via `#shared/...`.
- **`app/` and `server/` never import each other directly:** Communication happens strictly through Nitro HTTP API endpoints and shared contracts in `#shared/...`.
- **No complex business logic in `.vue` files or `server/api/`:**
  - Slot math, overlap detection, 30-minute turnaround buffer, pricing calculations, and setup URL serialization live in `shared/domain/`.
  - Database queries and transactions live in `server/services/`.
  - `server/api/` handlers stay thin: parse/validate input with `shared/schemas/` → call service → return response.
- **Server-only secrets:** `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are read exclusively in `server/` (via `useRuntimeConfig()` or server env) and must never enter `runtimeConfig.public` or the client bundle.

## Database & Concurrency

- Use Drizzle ORM + `@libsql/client` (local `file:data/dev.db` in dev, Turso in prod). Native compiled drivers such as `better-sqlite3` are forbidden.
- **Double-booking protection:** Overlap checks (including the 30-minute turnaround buffer), gear stock validation, and booking insertion must run **inside a single transaction** in `server/services/`.

## Design System, Accessibility & Web Audio

- **Tactile Hardware / Swiss Grid:** No blurred `box-shadow`; visual hierarchy is built with matte surface tokens (`--bg-canvas`, `--bg-panel`, `--bg-recessed`) and crisp `1px` borders (`--border-grid`, `--border-strong`). Border radius is `0px–2px` (`9999px` only for LED indicators and toggles).
- **Numbers & time:** Use monospace typography with `font-variant-numeric: tabular-nums` so numbers never shift horizontally during recalculation.
- **Accessibility (a11y):** Full keyboard navigation (including `ArrowLeft`/`ArrowRight` and `Shift+Arrow` on the timeline), visible focus rings, semantic ARIA roles, WCAG AA+ contrast, and full `prefers-reduced-motion` support.
- **Web Audio API (`useAudioSfx`):** Client-only procedural synthesis with zero MP3 assets; defaults to `[SFX: OFF]`.
