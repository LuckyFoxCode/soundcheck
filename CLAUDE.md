# SOUNDCHECK

Hourly podcast and audio studio booking platform (`SOUNDCHECK // STUDIO BOOKING`) featuring a multi-page catalog, interactive timeline, studio gear setup builder, instant `[Client | Owner]` mode switcher, dual-theme Refined Tactile Studio UI (`Dark Obsidian` / `Soft Light`), and procedural Web Audio SFX.

Full product and technical specification: [`docs/BRIEF.md`](docs/BRIEF.md).

## Stack

- **Frontend:** Nuxt 4, Vue 3 (`<script setup>`), TypeScript (`strict`), Pinia, Tailwind CSS v4 (CSS-first)
- **Backend:** Nuxt Nitro server routes (`server/api/`, `server/services/`)
- **Database:** Drizzle ORM + libSQL / Turso (`@libsql/client`: local `file:data/dev.db` in dev, Turso in prod)
- **Validation:** Zod (+ `drizzle-zod`) — shared contracts across client and server
- **Code Quality:** `@nuxt/eslint` (Flat Config + `eslint-plugin-vuejs-accessibility`) + Prettier (`prettier-plugin-tailwindcss` + `eslint-config-prettier`)
- **Testing:** Vitest (`@vitest/coverage-v8`) for unit tests + Playwright for E2E
- **CI/CD & Hosting:** GitHub Actions (`lint`, `typecheck`, `test`, `build`) + Vercel / Cloudflare

## Getting Started

Requires Node 24+ and pnpm 12.

```bash
pnpm install
Copy-Item .env.example .env   # macOS/Linux: cp .env.example .env
pnpm db:migrate               # apply Drizzle migrations to data/dev.db
pnpm db:seed                  # seed demo studios and gear
pnpm dev                      # start Nuxt dev server
```

Common scripts:

```bash
pnpm db:generate              # generate a SQL migration after editing server/db/schema.ts
pnpm db:push                  # push schema directly to local dev DB without a migration file
pnpm db:studio                # open Drizzle Studio in the browser
pnpm format:check             # check Prettier formatting + Tailwind class sorting
pnpm lint                     # run ESLint (+ vuejs-accessibility)
pnpm typecheck                # run type checking (nuxt typecheck / vue-tsc)
pnpm test                     # run Vitest unit tests
pnpm test:coverage            # run unit tests with coverage thresholds for shared/
pnpm test:e2e                 # run Playwright E2E tests
pnpm build                    # production build
```

## Rules

- **Cross-platform (Windows + macOS):** No Docker, no symlinks, no native compiled dependencies (`better-sqlite3` and similar packages are forbidden; use `@libsql/client`).
- **Secrets & local databases:** Never commit `.env`, `.env.*` (except `.env.example`), or `data/`.
- **Language policy:**
  - **Repository content:** All files in the repository — code, comments, JSDoc, test descriptions, docs, AI rules, `README.md`, commit messages, PRs, issues, and GitHub comments — must be **strictly in English**.
  - **Chat with the owner:** Always communicate with the owner **in Russian**, in senior-mentor mode (see `.claude/rules/mentor-mode.md`).
- **Git:** Never run `git commit` or `git push` unless the owner explicitly asks. Commits must be authored by the owner (`LuckyFoxCode`) with zero AI attribution.

## Commits & Branches

Commit format follows Conventional Commits: `type(scope): subject`, e.g. `feat(timeline): add keyboard range selection`, `fix(booking): enforce 30m turnaround buffer`.

- `type`: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`, `build`, `perf`.
- `scope`: lowercase area in parentheses (`ui`, `timeline`, `gear`, `owner`, `domain`, `db`, `api`, `audio`, `a11y`, `ci`, `docs`, etc.), or omitted for repo-wide changes.
- `subject`: English, lowercase, imperative mood (`add`, `fix`, `update`), no trailing period.
- Branch naming & flow: `type/short-description` (`feat/drizzle-schema`, `fix/slot-overlap-race`) branched from `dev` → PR into `dev` → PR from `dev` into `main`. After initial setup, do not work directly on `main`.
- See [`.claude/rules/workflow.md`](.claude/rules/workflow.md) for full Git, PR, and verification rules.

## For AI Agents

Topic-specific rules live in `.claude/rules/`:

- [`mentor-mode.md`](.claude/rules/mentor-mode.md) — senior-mentor workflow, code review pause after edits, and model/skill selection recommendations;
- [`workflow.md`](.claude/rules/workflow.md) — Git policy, verification checklist, and files that must not be edited manually;
- [`architecture.md`](.claude/rules/architecture.md) — Strict Layer Architecture, import boundaries, database concurrency, Swiss Grid UI, a11y, and Web Audio rules.
