# SOUNDCHECK — AI Agent Guide

The primary project document is [`CLAUDE.md`](CLAUDE.md). Read it before starting work (stack, commands, language policy, rules, commits, and branches).

Product and technical context: [`docs/BRIEF.md`](docs/BRIEF.md).

Topic-specific rules live in `.claude/rules/`:

- `mentor-mode.md` — senior-mentor mode (explain architecture before code, pause for review after edits, model selection hints);
- `workflow.md` — Git policy (commits only as the owner and only on explicit request), verification checklist, and restricted files;
- `architecture.md` — layer layout (`shared/`, `server/`, `app/`, `tests/`), import boundaries, Swiss Grid UI, a11y, and Web Audio rules.

If your tool does not auto-load `.claude/rules/`, read the relevant file manually before editing. There are no symlinks in this repository: everything must work identically on Windows and macOS.

**Non-negotiable rules for every agent:** All repository files (code, comments, tests, docs, rules), PRs, issues, GitHub comments, and commit messages must be in English with zero AI attribution; commit and push only as the owner (`LuckyFoxCode`) and only on explicit request. Always chat with the owner in Russian.
