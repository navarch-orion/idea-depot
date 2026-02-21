# 💡 Idea Depot

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org)
[![Built for OpenClaw](https://img.shields.io/badge/Built%20for-OpenClaw-blueviolet.svg)](https://openclaw.ai)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**Capture links from your phone. Let your AI agent do the rest.**

---

## The Problem

Your social feed is a goldmine — useful articles, insightful threads, videos worth watching. But your current workflow is broken:

- 📋 **Copy-paste to notes** → notes graveyard. Never read again.
- 🔖 **Bookmarks** → same graveyard, different app.
- 📱→💬 **Switch to your agent's DM to paste a link** → you've already lost your place and your train of thought.

You need a **zero-friction capture layer** that gets out of your way, and an **async processing pipeline** that works while you sleep.

---

## The Solution

**iOS Share Sheet → Express API → OpenClaw cron → curated, AI-processed feed**

1. **Capture:** Tap Share → Idea Depot on iOS. Link is saved instantly. Back to scrolling.
2. **Store:** Express server logs it to SQLite with status `new`.
3. **Process:** Your OpenClaw agent runs every 4 hours, pulls all `new` ideas, and:
   - Fetches tweets/threads via `bird` CLI
   - Transcribes X videos via `yt-dlp` + `whisper`
   - Generates a title, summary, tags, and an **agent take**
   - Marks the idea `reviewed`
4. **Review:** Open the web dashboard or get a morning briefing in your agent's DM.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  CAPTURE                                                      │
│  iOS Share Sheet → iOS Shortcut → GET /add?url=...           │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│  STORE                                                        │
│  Express server (Node.js) + SQLite (better-sqlite3)          │
│  Accessible via Tailscale or local network                   │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│  PROCESS  (OpenClaw cron, every 4 hours)                     │
│  ├── X/Twitter: bird CLI → thread + article extraction       │
│  ├── Video: yt-dlp + ffmpeg + whisper → transcript           │
│  ├── General web: web_fetch + safe_fetch                     │
│  └── LLM: title + summary + tags + agent take                │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│  REVIEW                                                       │
│  ├── Web dashboard: http://YOUR_SERVER_IP:PORT               │
│  └── Morning briefing: agent DM summary of overnight items   │
└─────────────────────────────────────────────────────────────┘
```

---

## Screenshots

The dashboard is a dark-mode SPA that shows all your captured ideas with status filters, tag badges, and the agent's take on each link.

*Screenshots coming soon — the dashboard is vanilla HTML/CSS/JS in `public/index.html`, mobile-friendly, no build step required.*

---

## Stack

| Layer | Tool |
|---|---|
| Server | [Express](https://expressjs.com/) + [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| Capture | iOS Shortcuts (native, free) |
| X/Twitter | [bird CLI](https://github.com/steipete/bird) + [FX Twitter API](https://github.com/FixTweet/FxTwitter) |
| Video | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + [ffmpeg](https://ffmpeg.org/) + [whisper](https://github.com/openai/whisper) |
| Scheduling | OpenClaw cron |
| VPN access | [Tailscale](https://tailscale.com/) (optional but recommended) |

**Cost:** $0 for capture, extraction, and transcription. Only cost is LLM API tokens for summary generation (fractions of a cent per idea).

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/navarch-orion/idea-depot.git
cd idea-depot
npm install
```

### 2. Configure

```bash
cp .env.example .env
# Edit .env — set PORT and ALLOWED_IPS
```

### 3. Start the server

```bash
npm start
# Server running on http://localhost:7778
```

For production, use a process manager:

```bash
# With PM2
pm2 start server.js --name idea-depot
pm2 save
```

### 4. Set up iOS Shortcut

See [`docs/ios-shortcut.md`](docs/ios-shortcut.md) for a step-by-step guide.

The shortcut calls:
```
http://YOUR_SERVER_IP:YOUR_PORT/add?url=[URL]
```

### 5. Configure Tailscale (recommended)

Tailscale lets your iOS device reach your home server without port-forwarding:

1. Install Tailscale on your server and iPhone
2. Use your Tailscale IP in the iOS Shortcut instead of local IP
3. Works anywhere in the world, zero config

### 6. Set up OpenClaw cron

See [`docs/openclaw-cron.md`](docs/openclaw-cron.md) for the full cron configuration.

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | List all ideas (supports `?status=new\|reviewed\|archived`) |
| `GET` | `/add?url=URL` | Add idea (iOS Shortcut friendly) |
| `POST` | `/` | Add idea with JSON body `{ url, title, content }` |
| `PUT` | `/:id` | Update idea (title, summary, tags, agent_take, status) |
| `DELETE` | `/:id` | Delete idea |

---

## Processing Pipeline

See [`docs/x-pipeline.md`](docs/x-pipeline.md) for the X/Twitter processing pipeline.

Your OpenClaw cron job polls for `new` ideas and enriches each one:

```
URL type?
├── twitter.com / x.com
│   ├── Has video? → yt-dlp → ffmpeg → whisper → transcript
│   └── Tweet/Thread/Article? → bird CLI → full text
├── youtube.com / youtu.be → yt-dlp → whisper → transcript
└── General URL → web_fetch → extract readable text
        ↓
LLM generates: title + summary + tags + agent take
        ↓
PUT /ideas/:id with enriched data + status: reviewed
```

---

## Data Model

```sql
CREATE TABLE ideas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT DEFAULT '',
  url         TEXT DEFAULT '',
  content     TEXT DEFAULT '',
  summary     TEXT DEFAULT '',
  tags        TEXT DEFAULT '[]',    -- JSON array
  agent_take  TEXT DEFAULT '',
  status      TEXT DEFAULT 'new',   -- new | reviewed | archived
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);
```

---

## Built for OpenClaw

This project is designed to work with [OpenClaw](https://openclaw.ai) as the AI processing layer. OpenClaw's cron system, `bird` CLI integration, and tool ecosystem make the async processing pipeline possible.

That said, the server is a plain Express app — you can use any agent framework or script to drive the processing step.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

---

## License

MIT — see [LICENSE](LICENSE).
