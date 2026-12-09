import type { Article, NewsSource } from "./api";

/** Short label + token-backed colour class for each provider. */
export const SOURCE_META: Record<NewsSource, { label: string; short: string; dot: string; badge: string }> = {
  hackernews: { label: "Hacker News", short: "HN", dot: "bg-source-hn", badge: "bg-source-hn text-white" },
  devto: { label: "DEV", short: "DEV", dot: "bg-source-devto", badge: "bg-source-devto text-background" },
  reddit: { label: "Reddit", short: "r/", dot: "bg-source-reddit", badge: "bg-source-reddit text-white" },
  rss: { label: "RSS", short: "RSS", dot: "bg-source-rss", badge: "bg-source-rss text-white" },
};

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/** "3 hr. ago", "yesterday", "just now". */
export function timeAgo(iso: string | null, now = Date.now()) {
  if (!iso) return null;
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

export const compact = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** "github.com" from a URL, for the byline. */
export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Where the comments live: HN / Reddit threads, otherwise the article itself. */
export const discussionUrl = (a: Article) => (typeof a.extra?.discussion_url === "string" ? a.extra.discussion_url : null);

/** Best one-paragraph blurb: AI summary first, then the provider's description. */
export const blurb = (a: Article) => a.summary?.trim() || a.description?.trim() || null;

/** Small byline detail per source: subreddit, feed name or reading time. */
export function sourceDetail(a: Article) {
  if (a.extra?.subreddit) return `r/${a.extra.subreddit}`;
  if (a.extra?.feed_name) return String(a.extra.feed_name);
  return null;
}
