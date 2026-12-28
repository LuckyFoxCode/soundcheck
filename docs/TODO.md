# SOUNDCHECK — Deferred Follow-Ups

Actionable backlog captured during the Phase 2 (`feat/booking-ui`) code review so items are not lost before Phase 3 and Phase 4.

## Phase 3 — Fullstack, Database & Owner Mode

- **Schema alignment (`server/db/schema.ts`, `server/db/seed.ts`):**
  - Add `format` column (`vocal` | `podcast` | `video`) to `studios` to match `/studios` catalog filters.
  - Add optional `image_url` column to `studios` to prepare for room photography.
  - Map `featuresJson` cleanly at the API/service boundary to `features: string[]`.
- **Date-scoped schedules:**
  - Replace `getMockScheduleBlocks(studioSlug)` (ignores `store.date`) with Nitro API calls scoped by `(studioId, date)`.
- **Real-time gear inventory:**
  - Compute remaining available gear stock per overlapping booking window inside server transactions; update `GearRack.vue` copy back to live inventory once backed by the API.
- **Persistence & pass flow:**
  - Wire `Confirm Booking` in `app/pages/book.vue` to the transactional Nitro booking endpoint and redirect to `/pass/[id]` (`CallSheetPass` with QR code and `@media print`).
  - Build `/owner` console (multi-room schedule board, maintenance slot blocking, booking statuses, gear stock management).
- **URL setup sync polish (`app/composables/useSetupUrlSync.ts`):**
  - Sync browser back/forward (`route.query` → `store`) cleanly without feedback loops.
  - Preserve unrelated query parameters when calling `router.replace({ query })`.

## Phase 4 — Visual Polish, Refactoring & Packaging

- **Studio photography & landing page:**
  - Generate cohesive studio photography set in `public/images/studios/` (`Vocal Booth A`, `Podcast Lab B`, `Video-Podcast Suite C`).
  - Add `16:10` preview photos to `/studios` cards and build `/studios/[slug]` room detail page (gallery, acoustic specs, included gear, daily schedule preview).
  - Replace Phase 1 hardware demo on `/` with the real studio showcase landing page.
- **Icons:**
  - Evaluate migrating inline UI SVGs (6 small icons across `AppHeader.vue`, `studios/index.vue`, `index.vue`) to `lucide-vue-next` once Phase 3/4 views are built.
- **Small code-hygiene cleanups (from Phase 2 Standards review):**
  - Extract shared `readFirstQueryValue` helper (currently duplicated in `app/composables/useSetupUrlSync.ts` and `app/pages/studios/index.vue`).
  - Extract shared duration formatter (`${hours}h` / `${hours.toFixed(1)}h`, currently duplicated across `timelineDisplay.ts`, `book.vue`, and `studios/index.vue`).
  - Extract filter parsing / matching helpers from `app/pages/studios/index.vue` into `shared/domain/` (with unit tests) once Nitro API shares the same query contract.
  - Keep prose (`up to` / `Up to`) outside `font-mono` spans in `app/pages/book.vue` and `app/pages/studios/index.vue`.
  - Document `app/utils/` in `docs/BRIEF.md` §5 and `.claude/rules/architecture.md` if it remains after Phase 3 API migration.
- **Testing & QA:**
  - Add Playwright E2E coverage (booking flow, slot conflicts, touch drag on mobile viewport, Owner mode).
  - Verify contrast, `prefers-reduced-motion`, Lighthouse, and write the showcase `README.md`.
