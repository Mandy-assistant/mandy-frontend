import type { Metadata } from "next";
import type { NewsSource } from "@/features/news/api";
import { NewsScreen } from "@/features/news/components/NewsScreen";

export const metadata: Metadata = { title: "News" };

const SOURCES: NewsSource[] = ["hackernews", "devto", "reddit", "rss"];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const all = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const sp = await searchParams;
  return (
    <NewsScreen
      initial={{
        tab: first(sp.tab) === "saved" ? "saved" : "latest",
        query: (first(sp.q) ?? "").trim().slice(0, 100),
        category: first(sp.category) || null,
        sources: all(sp.source).filter((s): s is NewsSource => SOURCES.includes(s as NewsSource)),
        summarize: first(sp.ai) === "1",
      }}
    />
  );
}
