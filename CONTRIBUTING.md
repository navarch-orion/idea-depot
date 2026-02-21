# Contributing to Idea Depot

Thanks for your interest in contributing! This is a small, focused project — contributions that keep it that way are most welcome.

---

## What we're looking for

**Great contributions:**
- Bug fixes and stability improvements
- Better error handling / retry logic
- Additional capture sources (RSS, email, Slack, etc.)
- Dashboard improvements (search, bulk actions, keyboard nav)
- Documentation improvements and corrections
- New processing pipeline docs (e.g. Reddit pipeline, YouTube pipeline)

**Out of scope:**
- Heavy frameworks (React, Vue, etc.) — we're intentionally vanilla
- Cloud-hosted versions — this is a self-hosted tool
- Multi-user / auth systems — scope creep for a personal tool
- Breaking the "iOS Shortcut → SQLite → cron" simplicity

---

## Getting started

```bash
# Fork the repo, then clone your fork
git clone https://github.com/YOUR_USERNAME/idea-depot.git
cd idea-depot

# Install dependencies
npm install

# Copy env config
cp .env.example .env

# Start the server
npm run dev
```

---

## Making changes

1. **Create a branch** — `git checkout -b feature/your-feature-name`
2. **Make your changes** — keep them focused and minimal
3. **Test manually** — spin up the server, test the endpoints, try the dashboard
4. **Commit clearly** — `git commit -m "feat: add bulk archive button to dashboard"`
5. **Open a PR** — describe what you changed and why

---

## Commit style

We use a loose version of [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Use for |
|---|---|
| `feat:` | New feature |
| `fix:` | Bug fix |
| `docs:` | Documentation |
| `style:` | Formatting, CSS tweaks |
| `refactor:` | Code cleanup without behavior change |
| `chore:` | Dependency updates, tooling |

---

## Privacy rules (strict)

This project is used by people to store personal browsing habits. Keep privacy in mind:

- **Never log URL contents** — only log that a URL was received
- **No telemetry** — zero phoning home
- **IP allowlist stays local** — don't add cloud auth that weakens the local-first model
- **Database stays local** — no sync features that upload idea content

---

## Code style

- ES modules (`import/export`) — no CommonJS
- No TypeScript (keeping the bar low for contributors)
- No transpilation step — runs directly on Node 18+
- Prefer clarity over cleverness
- Comments where the *why* isn't obvious

---

## Reporting issues

Open a GitHub Issue with:
- What you expected to happen
- What actually happened
- Steps to reproduce
- Node.js version (`node --version`)
- OS

---

## Questions?

Open a Discussion on GitHub. We're friendly.
