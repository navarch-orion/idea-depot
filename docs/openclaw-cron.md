# OpenClaw Cron Setup

This guide shows you how to configure an OpenClaw cron job that automatically processes new ideas every 4 hours.

The cron job:
1. Fetches all ideas with `status: new`
2. Detects the link type (X/Twitter, YouTube, general web)
3. Extracts content using the right tool
4. Asks the LLM to generate title, summary, tags, and an agent take
5. Updates the idea via `PUT /ideas/:id` and marks it `reviewed`

---

## How it works

```
Every 4 hours:
  GET /ideas?status=new
  For each idea:
    ├── x.com / twitter.com → bird CLI (+ yt-dlp/whisper for videos)
    ├── youtube.com / youtu.be → yt-dlp + whisper
    └── everything else → web_fetch
  Generate: title, summary, tags[], agent_take
  PUT /ideas/:id { title, summary, tags, agent_take, status: "reviewed" }
```

---

## OpenClaw Cron Config

Add this to your OpenClaw cron configuration. Copy and adapt the prompt to match your agent's voice.

```json
{
  "id": "idea-depot-processor",
  "label": "Idea Depot — Process new captures",
  "schedule": "0 */4 * * *",
  "model": "anthropic/claude-opus-4-5",
  "thinking": "low",
  "prompt": "You are a research assistant that processes captured links for later review.\n\nYour task:\n1. Fetch new ideas from the Idea Depot API: GET http://localhost:YOUR_PORT/ideas?status=new\n2. For each idea, extract its content using the appropriate method (see below)\n3. Generate a title, summary, tags, and brief agent take for each\n4. Update each idea via PUT http://localhost:YOUR_PORT/ideas/:id\n\n## Content extraction rules\n\n### X/Twitter (x.com, twitter.com)\n- Use bird CLI: `bird read URL --json` for single tweets\n- Use: `bird thread URL --json` for conversations\n- If bird fails, fall back to FX Twitter API: `curl -s 'https://api.fxtwitter.com/status/TWEET_ID'`\n- If the tweet contains a video: run yt-dlp → ffmpeg → whisper pipeline (see x-pipeline.md)\n\n### YouTube (youtube.com, youtu.be)\n- Download audio: `yt-dlp -x --audio-format mp3 -o /tmp/idea-%(id)s.%(ext)s URL`\n- Transcribe: `whisper /tmp/idea-*.mp3 --model base --output_format txt --output_dir /tmp/`\n- Read transcript from /tmp/\n- Clean up temp files after\n\n### General web pages\n- Use web_fetch to retrieve readable content\n- Extract the main article text\n\n## What to generate\n\nFor each idea, produce:\n- `title`: A clear, descriptive title (max 80 chars)\n- `summary`: 2-4 sentences capturing the key points\n- `tags`: Array of 2-5 lowercase topic tags (e.g. [\"ai\", \"productivity\", \"research\"])\n- `agent_take`: 1-2 sentences with your honest assessment — is this worth reading? Why?\n- `status`: \"reviewed\"\n\n## Update the idea\n\nPUT http://localhost:YOUR_PORT/ideas/:id\nContent-Type: application/json\n{\n  \"title\": \"...\",\n  \"summary\": \"...\",\n  \"tags\": [\"tag1\", \"tag2\"],\n  \"agent_take\": \"...\",\n  \"status\": \"reviewed\"\n}\n\nProcess all new ideas and report how many you processed. If content extraction fails for an idea, still update its status to 'reviewed' with a note in the summary so it doesn't get reprocessed indefinitely.",
  "notify": false,
  "timeout": 300
}
```

---

## Adding it to OpenClaw

In your OpenClaw config directory, add the cron entry above to your crons list. In most setups this lives at `~/.clawd/crons.json` or equivalent — check your OpenClaw documentation.

```bash
# Verify the cron was loaded
openclaw cron list
```

---

## Testing manually

Before relying on the cron, test the pipeline manually:

```bash
# Add a test idea
curl "http://localhost:YOUR_PORT/ideas/add?url=https://x.com/example/status/123"

# Verify it was stored
curl http://localhost:YOUR_PORT/ideas?status=new | python3 -m json.tool

# Trigger the cron manually via your OpenClaw CLI
# (check your OpenClaw docs for the exact command)
```

---

## Morning Briefing (optional)

Add a second cron job that sends you a DM summary of what your agent processed overnight:

```json
{
  "id": "idea-depot-briefing",
  "label": "Idea Depot — Morning briefing",
  "schedule": "0 8 * * *",
  "model": "anthropic/claude-haiku-4-5",
  "prompt": "Fetch today's reviewed ideas from Idea Depot:\nGET http://localhost:YOUR_PORT/ideas?status=reviewed\n\nFilter to ideas updated in the last 24 hours.\n\nWrite a concise morning briefing (5-10 bullet points max) covering:\n- Most interesting finds\n- Any action items or things worth following up on\n- Overall theme or pattern if there is one\n\nKeep it short. The goal is 60-second read.",
  "notify": true,
  "notifyChannel": "telegram"
}
```

---

## Tuning

| Setting | Recommendation |
|---|---|
| `schedule` | `0 */4 * * *` (every 4h) — adjust to taste |
| `model` | `claude-opus-*` for best summaries; `claude-haiku-*` for cost savings |
| `thinking` | `low` is fine; `none` for haiku |
| `timeout` | `300` seconds — whisper transcription can take a while |

---

## Troubleshooting

**Ideas stay at `new` after cron runs**
- Check cron logs for errors
- Verify the server is reachable from the cron context (`curl http://localhost:YOUR_PORT/ideas`)
- Ensure bird CLI, yt-dlp, and whisper are on PATH

**Whisper fails**
- Install whisper: `pip install openai-whisper`
- For faster transcription: use `--model tiny` or `--model base`
- Ensure ffmpeg is installed: `brew install ffmpeg` (macOS)

**bird CLI fails**
- Verify bird is installed and authenticated (needs Chrome with X logged in)
- Fall back to FX Twitter API for simple tweet metadata
