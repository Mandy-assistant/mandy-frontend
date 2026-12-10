"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError, isAbort } from "@/lib/api";
import { listMail, markAllMailRead, setMailRead, type JobEmail, type MailCategory } from "./api";
import { announceMailChanged } from "./utils";

export type MailQuery = { category: MailCategory | null; unread: boolean };

const PAGE_SIZE = 20;

type FeedState = {
  key: string;
  items: JobEmail[];
  page: number;
  totalPages: number;
  total: number;
  unread: number;
  error: string | null;
};

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Couldn't load your job mail. Please try again.");

const fetchPage = (q: MailQuery, page: number, signal: AbortSignal) =>
  listMail({ page, limit: PAGE_SIZE, category: q.category ? [q.category] : undefined, unread: q.unread }, signal);

/**
 * Paged job-mail list for a category / unread filter. A new filter replaces the list, and answers
 * for an older filter are dropped. Read-state changes are optimistic and roll back on failure.
 */
export function useMailFeed(query: MailQuery) {
  const key = JSON.stringify(query);
  const [state, setState] = useState<FeedState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const moreController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    moreController.current?.abort();
    fetchPage(JSON.parse(key) as MailQuery, 1, controller.signal)
      .then((res) =>
        setState({
          key,
          items: res.items,
          page: res.page,
          totalPages: res.total_pages,
          total: res.total,
          unread: res.unread_count,
          error: null,
        }),
      )
      .catch((e) => {
        if (isAbort(e)) return;
        setState({ key, items: [], page: 0, totalPages: 0, total: 0, unread: 0, error: errorText(e) });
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
      const res = await fetchPage(JSON.parse(key) as MailQuery, current.page + 1, controller.signal);
      setState((prev) => {
        if (!prev || prev.key !== key) return prev;
        const seen = new Set(prev.items.map((m) => m.id));
        return {
          ...prev,
          items: [...prev.items, ...res.items.filter((m) => !seen.has(m.id))],
          page: res.page,
          totalPages: res.total_pages,
          total: res.total,
          unread: res.unread_count,
        };
      });
    } catch (e) {
      if (!isAbort(e)) toast.error(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  }, [current, hasMore, loadingMore, key]);

  const patch = useCallback(
    (fn: (s: FeedState) => FeedState) => setState((prev) => (prev && prev.key === key ? fn(prev) : prev)),
    [key],
  );

  /** Mark one email read/unread (optimistic). */
  const setRead = useCallback(
    async (email: JobEmail, isRead: boolean) => {
      if (email.is_read === isRead) return;
      const apply = (read: boolean) =>
        patch((s) => ({
          ...s,
          items: s.items.map((m) => (m.id === email.id ? { ...m, is_read: read } : m)),
          unread: Math.max(0, s.unread + (read ? -1 : 1)),
        }));
      apply(isRead);
      try {
        await setMailRead(email.id, isRead);
        announceMailChanged();
      } catch (e) {
        apply(!isRead);
        toast.error(e instanceof ApiError ? e.message : "Couldn't update that email");
      }
    },
    [patch],
  );

  const markAllRead = useCallback(async () => {
    const before = current;
    patch((s) => ({ ...s, items: s.items.map((m) => ({ ...m, is_read: true })), unread: 0 }));
    try {
      await markAllMailRead();
      announceMailChanged();
    } catch (e) {
      if (before) patch(() => before);
      toast.error(e instanceof ApiError ? e.message : "Couldn't mark everything as read");
    }
  }, [current, patch]);

  /** Put an email fetched on its own (from a notification link) at the right place in the list. */
  const insert = useCallback(
    (email: JobEmail) =>
      patch((s) =>
        s.items.some((m) => m.id === email.id)
          ? s
          : { ...s, items: [...s.items, email].sort((a, b) => b.received_at.localeCompare(a.received_at)) },
      ),
    [patch],
  );

  /** Refetch page 1 without blanking the list (after a sync or a push while the page is open). */
  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  const reload = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);

  return {
    items: current?.items ?? [],
    total: current?.total ?? 0,
    unread: current?.unread ?? 0,
    error: current?.error ?? null,
    loading: !current,
    loadingMore,
    hasMore,
    loadMore,
    setRead,
    markAllRead,
    insert,
    refresh,
    reload,
  };
}
