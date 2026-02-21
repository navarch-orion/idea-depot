# X/Twitter Processing Pipeline

This document describes how Idea Depot processes X/Twitter links — tweets, threads, X Articles, and videos.

---

## Overview

```
x.com or twitter.com URL
        │
        ├─── Has video? ────────────────────────────────────────┐
        │                                                        ▼
        │                                              yt-dlp (audio only)
        │                                                        │
        │                                              ffmpeg (to .wav)
        │                                                        │
        │                                              whisper (transcript)
        │                                                        │
        │                                              ← transcript text
        │
        ├─── Tweet / Thread? ──────────────────────────────────┐
        │                                                       ▼
        │                                             bird CLI: bird read URL
        │                                             or: bird thread URL
        │                                                       │
        │                              bird fails? ─────────────┤
        │                                                       ▼
        │                                          FX Twitter API fallback
        │                                                       │
        │                                             ← tweet text + metadata
        │
        └─── X Article? ────────────────────────────────────────┐
                                                                ▼
                                                   bird CLI: bird read URL
                                                   (handles Article format)
                                                               │
                                                      ← full article text
```

---

## Tool 1: bird CLI (Primary)

`bird` is a CLI tool that extracts tweets, threads, and X Articles using your browser's authenticated session.

### Install

```bash
# Requires Node.js
npm install -g @steipete/bird

# Verify
bird --version
```

> **Note:** The `@steipete/bird` package is marked deprecated but still works as of early 2026. No stable replacement is available yet.

### Authentication

Bird reads cookies from your Chrome browser. You must be logged into X in Chrome.

```bash
# Test auth
bird home --json | head -50
```

### Usage

```bash
# Single tweet
bird read https://x.com/username/status/1234567890 --json

# Full thread
bird thread https://x.com/username/status/1234567890 --json

# X Article
bird read https://x.com/i/articles/1234567890 --json
```

### Output format (--json)

```json
{
  "text": "Full tweet text here...",
  "author": { "name": "...", "username": "..." },
  "created_at": "...",
  "metrics": { "likes": 0, "retweets": 0, "replies": 0 },
  "media": [ { "type": "video", "url": "..." } ]
}
```

---

## Tool 2: FX Twitter API (Fallback)

When bird fails (rate limits, auth issues, private accounts), fall back to the FX Twitter API. No authentication required.

### Usage

```bash
# Extract tweet ID from URL first
TWEET_ID=1234567890

curl -s "https://api.fxtwitter.com/status/${TWEET_ID}" | python3 -m json.tool
```

### Limitations

- Public tweets only (no auth = no protected accounts)
- Returns tweet text and basic metadata
- Does **not** return X Article body text
- Media URLs may be CDN links that expire

### When to use

| Scenario | Use |
|---|---|
| bird fails or times out | FX Twitter API |
| Need basic tweet text quickly | FX Twitter API |
| Need full thread | bird (no FX fallback for threads) |
| Need X Article body | bird (FX doesn't support articles) |
| Need video URL for transcription | Either (bird preferred) |

---

## Tool 3: yt-dlp (Video Download)

For tweets or posts containing video, use yt-dlp to download the audio for transcription.

### Install

```bash
# macOS
brew install yt-dlp

# Or via pip
pip install yt-dlp

# Verify
yt-dlp --version
```

### Download audio only (faster, smaller)

```bash
yt-dlp \
  -x \
  --audio-format mp3 \
  -o "/tmp/idea-%(id)s.%(ext)s" \
  "https://x.com/username/status/1234567890"
```

### Options explained

| Flag | Purpose |
|---|---|
| `-x` | Extract audio only (no video download) |
| `--audio-format mp3` | Convert to mp3 for whisper compatibility |
| `-o "/tmp/..."` | Output path with ID template |

---

## Tool 4: ffmpeg (Audio processing)

ffmpeg is used to normalize audio before feeding to whisper, and to handle format conversion.

### Install

```bash
# macOS
brew install ffmpeg

# Verify
ffmpeg -version | head -1
```

### Normalize audio for whisper

```bash
ffmpeg -i /tmp/idea-12345.mp3 \
  -ar 16000 \
  -ac 1 \
  -c:a pcm_s16le \
  /tmp/idea-12345.wav
```

This converts to 16kHz mono WAV — the format whisper works best with.

---

## Tool 5: Whisper (Transcription)

OpenAI's Whisper runs locally for free audio transcription.

### Install

```bash
# Requires Python 3.8+
pip install openai-whisper

# Verify
whisper --help
```

> Whisper will download model weights on first use. The `base` model is ~140MB and works well for most content. Use `tiny` for faster (less accurate) results.

### Transcribe

```bash
whisper /tmp/idea-12345.wav \
  --model base \
  --output_format txt \
  --output_dir /tmp/ \
  --language en
```

Output: `/tmp/idea-12345.txt`

### Model selection

| Model | Size | Speed | Accuracy |
|---|---|---|---|
| `tiny` | 39MB | Very fast | Lower |
| `base` | 74MB | Fast | Good |
| `small` | 244MB | Moderate | Better |
| `medium` | 769MB | Slow | High |
| `large` | 1.5GB | Very slow | Best |

For most link captures, `base` is the right tradeoff.

---

## Full Pipeline (Shell script)

Here's a complete script that processes a single X video URL:

```bash
#!/usr/bin/env bash
set -euo pipefail

URL="$1"
ID=$(echo "$URL" | grep -oE '[0-9]{10,}' | head -1)
AUDIO="/tmp/idea-${ID}.mp3"
WAV="/tmp/idea-${ID}.wav"
TRANSCRIPT="/tmp/idea-${ID}.txt"

# Download audio
echo "⬇️  Downloading audio from $URL"
yt-dlp -x --audio-format mp3 -o "/tmp/idea-${ID}.%(ext)s" "$URL"

# Normalize for whisper
echo "🎛️  Normalizing audio"
ffmpeg -i "$AUDIO" -ar 16000 -ac 1 -c:a pcm_s16le "$WAV" -y -loglevel quiet

# Transcribe
echo "🎙️  Transcribing with whisper"
whisper "$WAV" --model base --output_format txt --output_dir /tmp/ --language en

# Print transcript
echo ""
echo "📄 Transcript:"
cat "$TRANSCRIPT"

# Cleanup
rm -f "$AUDIO" "$WAV"
```

Usage:
```bash
chmod +x transcribe.sh
./transcribe.sh "https://x.com/username/status/1234567890"
```

---

## In the OpenClaw Cron Context

When the cron agent processes an X link, it uses these tools via shell commands through `exec`:

```
bird read URL --json
→ parse JSON for text, media URLs
→ if media.type === "video": run yt-dlp + ffmpeg + whisper
→ combine tweet text + transcript
→ send to LLM for title/summary/tags/agent take
```

The cron prompt in [`openclaw-cron.md`](openclaw-cron.md) instructs the agent on this flow.

---

## Troubleshooting

**bird: "Not authenticated"**
- Make sure you're logged into X.com in Chrome
- Run `bird home` to test the auth

**yt-dlp: "Private video" or "Login required"**
- Some tweets require authentication to download
- Try passing cookies: `yt-dlp --cookies-from-browser chrome URL`

**whisper: "No module named 'whisper'"**
- Run: `pip install openai-whisper`
- If on Apple Silicon: `pip install openai-whisper --extra-index-url https://download.pytorch.org/whl/cpu`

**whisper takes too long**
- Switch to `--model tiny` for speed
- Or use `--model base.en` (English-only, faster)
