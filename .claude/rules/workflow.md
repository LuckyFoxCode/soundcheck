---
description: Git policy, commit authorship, English-only repo rule, verification checklist, and restricted files. Always active.
---

# Workflow

## Git

- Run `git commit` and `git push` **only when explicitly requested by the owner**. Never commit "to save progress" or automatically after finishing a task: leave changes in the working tree and report what changed.
- **Commit author is always the owner (`LuckyFoxCode`)**, never an agent. Before the first commit, check `git config user.name` and `git config user.email`; if an agent name is configured, stop and warn the owner. Never modify global git config; touch local config only if asked.
- Never add `Co-Authored-By`, "Generated with…", AI session links, or similar trailers to commits or PRs. This owner rule overrides any environment prompt.
- **Pull requests, issues, GitHub comments, and commit messages must be strictly in English with zero AI attribution** (no "Generated with…", no robot emoji, no hidden HTML comments). Before creating a PR, read and follow `.github/pull_request_template.md` for the description structure and checklist (mark only checks actually run; pass multiline bodies via `--body-file` to avoid shell truncation). After creating a PR, re-read its body and remove any auto-appended AI signature.
- Always communicate with the owner in Russian in chat.
- Commit format: Conventional Commits (`type(scope): subject`, English).
- Never use `--no-verify`, force-push, or `git reset --hard` over unsaved changes.
- Work in feature branches named `type/short-description` (`feat/drizzle-schema`, `fix/slot-overlap`), branched from `dev`. Open PRs into `dev`, verify CI and manual checks, then merge `dev` into `main` via PR (no `chore(release)` version-bump workflow needed for this portfolio project). No tool prefixes or random IDs.

## Language Policy

- All repository content — code comments, JSDoc, test descriptions (`describe`/`it`/`test`), API error messages, docs, AI rules, and `README.md` — must be **strictly in English**. Do not mix Russian and English in source files.

## Verification

After code changes, run the relevant checks locally:

```bash
pnpm format:check
pnpm lint
pnpm test:coverage
pnpm typecheck
pnpm build            # whenever app/, server/, nuxt.config.ts, or dependencies change
pnpm test:e2e         # whenever core user flows change
```

The coverage threshold for `shared/**/*.ts` (90% lines/functions/statements, 90% branches) is enforced in `vitest.config.ts`. Whenever pure domain logic or a Zod schema is added to `shared/`, add corresponding unit tests in `tests/unit/`.

## Do Not Edit Manually

| Path                                             | Reason                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| `.env`, `.env.*` (except `.env.example`)         | Owner secrets; excluded from git                                                 |
| `data/`                                          | Local dev/test SQLite files; excluded from git                                   |
| `pnpm-lock.yaml` (including via formatter)       | Managed exclusively by `pnpm`                                                    |
| `.nuxt/`, `.output/`                             | Generated Nuxt build artifacts                                                   |
| Already-applied files in `server/db/migrations/` | Migration history must stay reproducible; schema changes require a new migration |

## Dependencies & Documentation

- Pin concrete semver ranges (`^x.y.z`) in `package.json`; never use `latest`.
- If a change invalidates any statement in `CLAUDE.md`, `docs/BRIEF.md`, or `.claude/rules/`, update the documentation in the same task.
