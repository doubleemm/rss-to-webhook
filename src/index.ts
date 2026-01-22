interface Env {
  RSS_TRACKER: KVNamespace;
  WEBHOOK_URL: string;
}

interface RssItem {
  guid: string;
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

const RSS_URL = "https://developers.cloudflare.com/changelog/rss/index.xml";
const LAST_SEEN_KEY = "last_seen_guid";

export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log("Cron triggered at", new Date().toISOString());
    try {
      await processRssFeed(env);
      console.log("Cron completed successfully");
    } catch (error) {
      console.error("Cron failed:", error instanceof Error ? error.message : error);
      throw error;
    }
  },
} satisfies ExportedHandler<Env>;

async function processRssFeed(env: Env): Promise<void> {
  console.log("Fetching RSS feed:", RSS_URL);
  const response = await fetch(RSS_URL);
  if (!response.ok) {
    throw new Error(`RSS fetch failed: ${response.status} ${response.statusText}`);
  }
  const xml = await response.text();
  console.log("RSS response length:", xml.length);
  const items = parseRssItems(xml);
  console.log("Parsed items:", items.length);
  if (items.length === 0) {
    console.log("No items found in RSS feed");
    return;
  }
  const lastSeenGuid = await env.RSS_TRACKER.get(LAST_SEEN_KEY);
  console.log("Last seen GUID:", lastSeenGuid);
  const newItems = getNewItems(items, lastSeenGuid);
  console.log("New items to send:", newItems.length);
  for (const item of newItems.reverse()) {
    console.log("Sending to webhook:", item.title);
    await sendToWebhook(env.WEBHOOK_URL, item);
  }
  if (newItems.length > 0) {
    await env.RSS_TRACKER.put(LAST_SEEN_KEY, items[0].guid);
    console.log("Updated last seen GUID to:", items[0].guid);
  }
}

function parseRssItems(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const itemXml = match[1];
    items.push({
      guid: extractTag(itemXml, "guid"),
      title: extractTag(itemXml, "title"),
      link: extractTag(itemXml, "link"),
      description: extractTag(itemXml, "description"),
      pubDate: extractTag(itemXml, "pubDate"),
    });
  }
  return items;
}

function extractTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tag}>|<${tag}[^>]*>([\\s\\S]*?)</${tag}>`);
  const match = xml.match(regex);
  return match ? (match[1] || match[2] || "").trim() : "";
}

function getNewItems(items: RssItem[], lastSeenGuid: string | null): RssItem[] {
  if (!lastSeenGuid) return items.slice(0, 1);
  const index = items.findIndex((item) => item.guid === lastSeenGuid);
  return index === -1 ? items : items.slice(0, index);
}

async function sendToWebhook(webhookUrl: string, item: RssItem): Promise<void> {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      guid: item.guid,
      title: item.title,
      link: item.link,
      description: item.description,
      pubDate: item.pubDate,
    }),
  });
  if (!response.ok) {
    throw new Error(`Webhook failed: ${response.status} ${response.statusText}`);
  }
  console.log("Webhook response:", response.status);
}
