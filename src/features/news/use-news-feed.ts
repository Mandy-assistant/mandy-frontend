"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError, isAbort } from "@/lib/api";
import { listNews, listSaved, searchNews, type Article, type NewsSource, type Paginated, type SearchResult } from "./api";

export type FeedQuery =
  | { kind: "latest"; category: string | null; sources: NewsSource[] }
  | { kind: "search"; query: string; summarize: boolean; category: string | null; sources: NewsSource[] }
  | { kind: "saved" };

const PAGE_SIZE = 12;

function fetchPage(q: FeedQuery, page: number, signal: AbortSignal): Promise<Paginated | SearchResult> {
  const base = { page, limit: PAGE_SIZE };
  if (q.kind === "saved") return listSaved(base, signal);
  const filters = { ...base, category: q.category, source: q.sources };
  if (q.kind === "search") return searchNews({ ...filters, query: q.query, summarize: q.summarize }, signal);
  return listNews(filters, signal);
}

type FeedState = {
  key: string;
  items: Article[];
  page: number;
  totalPages: number;
  total: number;
  search: Pick<SearchResult, "sources_searched" | "errors"> | null;
  error: string | null;
};

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Couldn't load the news. Please try again.");

/**
 * Paged feed for the latest stories, a search, or saved articles. A new query replaces the list;
 * responses for an older query are dropped, so fast typing or tab switching never shows stale results.
 */
export function useNewsFeed(query: FeedQuery) {
  const key = JSON.stringify(query);
  const [state, setState] = useState<FeedState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const moreController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    moreController.current?.abort();
    fetchPage(JSON.parse(key) as FeedQuery, 1, controller.signal)
      .then((res) =>
        setState({
          key,
          items: res.items,
          page: res.page,
          totalPages: res.total_pages,
          total: res.total,
          search: "sources_searched" in res ? { sources_searched: res.sources_searched, errors: res.errors } : null,
          error: null,
        }),
      )
      .catch((e) => {
        if (isAbort(e)) return;
        setState({ key, items: [], page: 0, totalPages: 0, total: 0, search: null, error: errorText(e) });
      });
    return () => controller.abort();
  }, [key, attempt]);

  const current = state?.key === key ? state : null;
  const hasMore = !!current && !current.error && current.page < current.totalPages;

  const loadMore = useCallback(async () => {
    if (!current || !hasMore || loadingMore) return;
    const controller = new AbortController();
    moreController.current = controller;
    setLoadingMore(true);
    try {
      const res = await fetchPage(JSON.parse(key) as FeedQuery, current.page + 1, controller.signal);
      setState((prev) => {
        if (!prev || prev.key !== key) return prev;
        const seen = new Set(prev.items.map((a) => a.id));
        return {
          ...prev,
          items: [...prev.items, ...res.items.filter((a) => !seen.has(a.id))],
          page: res.page,
          totalPages: res.total_pages,
          total: res.total,
        };
      });
    } catch (e) {
      if (!isAbort(e)) toast.error(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  }, [current, hasMore, loadingMore, key]);

  /** Optimistic local edits (save/unsave) without refetching. */
  const updateItems = useCallback(
    (fn: (items: Article[]) => Article[]) =>
      setState((prev) => (prev && prev.key === key ? { ...prev, items: fn(prev.items) } : prev)),
    [key],
  );

  const reload = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);

  return {
    items: current?.items ?? [],
    total: current?.total ?? 0,
    search: current?.search ?? null,
    error: current?.error ?? null,
    loading: !current,
    loadingMore,
    hasMore,
    loadMore,
    updateItems,
    reload,
  };
}
