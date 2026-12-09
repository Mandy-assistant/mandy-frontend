import { api, toQuery } from "@/lib/api";

/** Mirrors mandy-backend app/features/news/schemas.py. */
export type NewsSource = "hackernews" | "devto" | "reddit" | "rss";

export type Article = {
  id: number;
  external_id: string;
  title: string;
  url: string;
  description: string | null;
  author: string | null;
  source: NewsSource;
  source_name: string;
  published_at: string | null;
  points: number;
  comments: number;
  tags: string[];
  category: string;
  category_source: "ai" | "rules";
  summary: string | null;
  takeaways: string[] | null;
  why_useful: string | null;
  summarized_at: string | null;
  created_at: string;
  extra: {
    discussion_url?: string;
    subreddit?: string;
    reading_time_minutes?: number | null;
    feed_name?: string;
    devto_tag?: string;
    [key: string]: unknown;
  };
  is_saved: boolean;
  saved_at?: string;
};

export type Paginated<T = Article> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export type SearchResult = Paginated & {
  query: string;
  sources_searched: string[];
  errors: { source: string; message: string }[];
};

export type Filters = {
  sources: { id: NewsSource; name: string; enabled: boolean }[];
  categories: string[];
  topics: string[];
};

export type CollectionRun = {
  id: number;
  trigger: string;
  status: "running" | "succeeded" | "partial" | "failed";
  topics: string[];
  stats: { inserted?: number; updated?: number; ai_summarized?: number; [key: string]: unknown };
  errors: Record<string, unknown>[];
  started_at: string;
  finished_at: string | null;
};

type FeedParams = { page: number; limit: number; source?: NewsSource[]; category?: string | null };

export const getFilters = (signal?: AbortSignal) => api<Filters>("/news/filters", { signal });

/** Stored articles, newest first. Cheap: never calls external providers. */
export const listNews = (params: FeedParams, signal?: AbortSignal) => api<Paginated>(`/news${toQuery(params)}`, { signal });

/**
 * On-demand search. Page 1 fetches live from Hacker News, DEV, Reddit and RSS (a few seconds),
 * stores the results, then every page reads from the database.
 */
export const searchNews = (params: FeedParams & { query: string; summarize?: boolean }, signal?: AbortSignal) =>
  api<SearchResult>(`/news/search${toQuery(params)}`, { signal });

export const listSaved = (params: { page: number; limit: number }, signal?: AbortSignal) =>
  api<Paginated>(`/news/saved${toQuery(params)}`, { signal });

export const saveArticle = (id: number) => api(`/news/${id}/save`, { method: "POST" });
export const unsaveArticle = (id: number) => api(`/news/${id}/save`, { method: "DELETE" });

/** Admin only: starts a background collection run across every default topic. */
export const startRefresh = () => api<CollectionRun>("/news/refresh", { method: "POST", body: { summarize: true } });
export const getRefreshStatus = (signal?: AbortSignal) => api<CollectionRun>("/news/refresh/status", { signal });
