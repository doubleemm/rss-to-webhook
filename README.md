# RSS to Webhook

A Cloudflare Worker that monitors the [Cloudflare Developers changelog RSS feed](https://developers.cloudflare.com/changelog/rss/index.xml) and posts new entries to a webhook.

## Installation

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Create a KV namespace:**
   ```bash
   npx wrangler kv namespace create RSS_TRACKER
   ```

3. **Update `wrangler.jsonc`** with the returned KV namespace ID:
   ```jsonc
   "kv_namespaces": [
     { "binding": "RSS_TRACKER", "id": "<your-kv-namespace-id>" }
   ]
   ```

4. **Set the webhook URL secret:**
   ```bash
   npx wrangler secret put WEBHOOK_URL
   ```
   Enter your webhook URL when prompted.

## Deployment

```bash
npm run deploy
```

## How It Works

- Runs every 15 minutes via Cron Trigger
- Fetches the RSS feed and parses items
- Compares against the last seen item stored in KV
- POSTs new items to the configured webhook as JSON
- Updates KV with the latest item's GUID

## Webhook Payload

Each new RSS item is sent as a POST request with this JSON body:

```json
{
  "guid": "https://developers.cloudflare.com/changelog/123",
  "title": "New feature released",
  "link": "https://developers.cloudflare.com/changelog/123",
  "description": "Description of the update...",
  "pubDate": "Wed, 22 Jan 2025 10:00:00 GMT"
}
```

## Local Development

```bash
npm run dev
```

To test the scheduled handler locally:
```bash
curl "http://localhost:8787/__scheduled?cron=*/15+*+*+*+*"
```

## Configuration

| Binding | Type | Description |
|---------|------|-------------|
| `RSS_TRACKER` | KV Namespace | Stores the last seen RSS item GUID |
| `WEBHOOK_URL` | Secret | Destination webhook URL |
