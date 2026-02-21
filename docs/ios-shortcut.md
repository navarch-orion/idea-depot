# iOS Shortcut Setup

This guide walks you through creating an iOS Shortcut that sends any shared link to your Idea Depot server with a single tap.

---

## Prerequisites

- iPhone or iPad running iOS 14+
- Idea Depot server running and reachable from your device
  - Use Tailscale (recommended) or local Wi-Fi
- Shortcuts app (built-in on iOS 13+)

---

## Step 1: Find your server address

Your Idea Depot server will be at:

```
http://YOUR_SERVER_IP:YOUR_PORT
```

Replace:
- `YOUR_SERVER_IP` — your server's IP on the local network, or your Tailscale IP
- `YOUR_PORT` — the port Idea Depot is running on (default: `7778`)

**Using Tailscale?** Open the Tailscale app and copy the IP address of your server machine. It will look like `100.x.x.x`. This is the recommended approach — it works from anywhere, no port forwarding needed.

---

## Step 2: Create the Shortcut

1. Open the **Shortcuts** app on your iPhone
2. Tap **+** to create a new shortcut
3. Tap **Add Action**

### Add these actions in order:

#### Action 1: URL
- Search for **"URL"**
- Enter:
  ```
  http://YOUR_SERVER_IP:YOUR_PORT/ideas/add?url=
  ```

#### Action 2: Combine Text
- Search for **"Combine Text"**  
- Set Text 1 to the **URL** variable from Action 1
- Set Text 2 to **Shortcut Input** (the shared URL will be appended)
- Set separator to **nothing** (empty)

#### Action 3: Get Contents of URL
- Search for **"Get Contents of URL"**
- Set URL to the **Combined Text** from Action 2
- Method: **GET**

> **Why GET instead of POST?** iOS Shortcuts sometimes struggle with POST requests to local servers. The `/ideas/add?url=` endpoint accepts GET requests specifically for this reason.

---

## Alternative: Simpler 2-action version

Some users find this simpler:

#### Action 1: Get Contents of URL
- URL: `http://YOUR_SERVER_IP:YOUR_PORT/ideas/add`
- Method: **GET**
- Add query parameter: `url` = **Shortcut Input**

---

## Step 3: Name the shortcut

Tap the shortcut name at the top and name it something short like:
- `Save to Idea Depot`
- `Capture`
- `💡 Capture`

---

## Step 4: Add to Share Sheet

1. Tap the **settings icon** (top right of the shortcut editor)
2. Under **Sharing**, enable **Show in Share Sheet**
3. Set **Shortcut Input** to **URLs**
4. Optionally restrict to **Safari, Chrome**, etc.

---

## Step 5: Test it

1. Open Safari and navigate to any page
2. Tap the **Share button** (box with arrow pointing up)
3. Scroll down and tap **Save to Idea Depot** (or your shortcut name)
4. You should see a success response — the link is now in your Idea Depot!

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Could not connect" | Check server is running; check IP and port |
| Works on Wi-Fi but not elsewhere | Set up Tailscale on both server and iPhone |
| Shortcut doesn't appear in Share Sheet | Make sure "Show in Share Sheet" is enabled and input type is set to URLs |
| Gets 403 Forbidden | Your device's IP isn't in `ALLOWED_IPS` — add your Tailscale IP range |

---

## Tips

- **Name it short** — it shows in the Share Sheet menu
- **Pin it to the top** — use it once and iOS will learn to surface it
- **Add a 🔔 notification** — add a "Show Notification" action after the fetch to confirm capture (optional)

---

## Optional: Add a confirmation notification

After the "Get Contents of URL" action, add:

**Action: Show Notification**
- Title: `💡 Captured`
- Body: `Added to Idea Depot`

This gives you visual confirmation that the link was saved.
