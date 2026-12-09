"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Bookmark, Loader2, Newspaper, RefreshCw, Search, SearchX, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, toQuery } from "@/lib/api";
import { cn } from "@/utils/cn";
import { getFilters, saveArticle, unsaveArticle, type Article, type Filters, type NewsSource } from "../api";
import { useNewsFeed, type FeedQuery } from "../use-news-feed";
import { useRefresh } from "../use-refresh";
import { SOURCE_META, timeAgo } from "../utils";
import { NewsCard, NewsCardSkeleton } from "./NewsCard";

export type NewsInitialState = {
  tab: "latest" | "saved";
  query: string;
  category: string | null;
  sources: NewsSource[];
  summarize: boolean;
};

/** Shown until /news/filters answers, so the chips never pop in. Matches the backend defaults. */
const DEFAULT_FILTERS: Filters = {
  sources: (Object.keys(SOURCE_META) as NewsSource[]).map((id) => ({ id, name: SOURCE_META[id].label, enabled: true })),
  categories: ["Frontend", "Backend", "AI", "Machine Learning", "DevOps", "Cloud", "Database", "General Technology"],
  topics: ["React", "Next.js", "Python", "FastAPI", "AI", "Machine Learning", "Backend", "DevOps", "Cloud"],
};

export function NewsScreen({ initial }: { initial: NewsInitialState }) {
  const [tab, setTab] = useState(initial.tab);
  const [query, setQuery] = useState(initial.query);
  const [draft, setDraft] = useState(initial.query);
  const [category, setCategory] = useState(initial.category);
  const [sources, setSources] = useState(initial.sources);
  const [summarize, setSummarize] = useState(initial.summarize);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const inputRef = useRef<HTMLInputElement>(null);

  const feedQuery = useMemo<FeedQuery>(() => {
    if (tab === "saved") return { kind: "saved" };
    if (query) return { kind: "search", query, summarize, category, sources };
    return { kind: "latest", category, sources };
  }, [tab, query, summarize, category, sources]);

  const feed = useNewsFeed(feedQuery);
  const { reload } = feed;
  const onRefreshed = useCallback(
    (run: { stats: { inserted?: number } }) => {
      const added = run.stats.inserted ?? 0;
      toast.success(added ? `${added} new ${added === 1 ? "story" : "stories"} added` : "You're all caught up");
      if (!query && tab === "latest") reload();
    },
    [query, tab, reload],
  );
  const { run, refreshing, refresh } = useRefresh(onRefreshed);

  // Filter options from the API.
  useEffect(() => {
    const controller = new AbortController();
    getFilters(controller.signal)
      .then(setFilters)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Keep the URL shareable and refresh-safe without a navigation.
  useEffect(() => {
    const qs = toQuery({
      tab: tab === "saved" ? "saved" : null,
      q: tab === "latest" ? query : null,
      category: tab === "latest" ? category : null,
      source: tab === "latest" ? sources : null,
      ai: tab === "latest" && query && summarize ? 1 : null,
    });
    window.history.replaceState(window.history.state, "", `/news${qs}`);
  }, [tab, query, category, sources, summarize]);

  // "/" focuses search, Escape clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]");
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const runSearch = (term: string) => {
    const q = term.trim().slice(0, 100);
    setDraft(q);
    setQuery(q);
    setTab("latest");
  };

  const clearSearch = () => {
    setDraft("");
    setQuery("");
    inputRef.current?.focus();
  };

  const toggleSource = (id: NewsSource) =>
    setSources((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const clearFilters = () => {
    setCategory(null);
    setSources([]);
  };

  const setSaved = async (a: Article, saved: boolean) => {
    const removeFromList = tab === "saved" && !saved;
    feed.updateItems((items) =>
      removeFromList ? items.filter((x) => x.id !== a.id) : items.map((x) => (x.id === a.id ? { ...x, is_saved: saved } : x)),
    );
    try {
      await (saved ? saveArticle(a.id) : unsaveArticle(a.id));
      if (!saved) {
        toast("Removed from saved", {
          action: {
            label: "Undo",
            onClick: async () => {
              await saveArticle(a.id).catch(() => toast.error("Couldn't restore it"));
              if (removeFromList) feed.reload();
              else feed.updateItems((items) => items.map((x) => (x.id === a.id ? { ...x, is_saved: true } : x)));
            },
          },
        });
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Couldn't update saved stories");
      if (removeFromList) feed.reload();
      else feed.updateItems((items) => items.map((x) => (x.id === a.id ? { ...x, is_saved: !saved } : x)));
    }
  };

  const enabledSources = filters.sources.filter((s) => s.enabled);
  const hasFilters = !!category || sources.length > 0;
  const searching = feed.loading && feedQuery.kind === "search";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
      {/* Heading */}
      <div className="flex items-start justify-between gap-4 sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">Tech news</p>
          <h1 className="mt-1.5 text-2xl font-semibold sm:text-3xl">Your daily read</h1>
          <p className="mt-1.5 max-w-xl text-muted-foreground">
            Fresh stories from Hacker News, DEV, Reddit and RSS, summarised and sorted by Mandy.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <RunStatus run={run} refreshing={refreshing} />
          <Button variant="outline" onClick={refresh} disabled={refreshing} aria-label="Collect the latest stories">
            <RefreshCw className={cn(refreshing && "animate-spin")} />
            <span className="max-sm:hidden">{refreshing ? "Refreshing…" : "Refresh"}</span>
          </Button>
        </div>
      </div>

      {/* Search */}
      <form
        role="search"
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(draft);
        }}
      >
        <div className="flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-4 shadow-card transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && draft) {
                e.preventDefault();
                clearSearch();
              }
            }}
            maxLength={100}
            type="search"
            enterKeyHint="search"
            placeholder="Search Rust, LLM agents, Postgres…"
            aria-label="Search news"
            className="h-10 min-w-0 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground/80 [&::-webkit-search-cancel-button]:hidden"
          />
          {draft && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
          <kbd className="hidden h-6 items-center rounded-md border px-1.5 font-mono text-[0.7rem] text-muted-foreground sm:inline-flex [form:focus-within_&]:hidden">
            /
          </kbd>
          <button
            type="button"
            onClick={() => setSummarize((v) => !v)}
            aria-pressed={summarize}
            title="Summarise new results with AI (slower)"
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[0.8rem] font-medium transition-colors",
              summarize ? "bg-primary-soft text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Sparkles className="size-4" />
            <span className="max-sm:hidden">AI summary</span>
          </button>
          <Button type="submit" size="lg" className="h-10 rounded-xl px-4" disabled={!draft.trim() || searching}>
            {searching ? <Loader2 className="animate-spin" /> : <Search className="sm:hidden" />}
            <span className="max-sm:hidden">Search</span>
          </Button>
        </div>
      </form>

      {/* Topic shortcuts */}
      <div className="mt-3 no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 text-[0.8rem] text-muted-foreground">Try</span>
        {filters.topics.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => runSearch(topic)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-[0.8rem] transition-colors",
              query.toLowerCase() === topic.toLowerCase()
                ? "border-primary/40 bg-primary-soft text-accent-foreground"
                : "bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
          >
            {topic}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section aria-label="Stories" className="min-w-0">
          {/* Tabs + count */}
          <div className="flex items-center justify-between gap-3">
            <div role="tablist" aria-label="Feed" className="inline-flex rounded-xl bg-muted p-1">
              {(
                [
                  ["latest", query ? "Results" : "Latest", Newspaper],
                  ["saved", "Saved", Bookmark],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.85rem] font-medium transition-colors",
                    tab === id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab === id && (
                    <motion.span
                      layoutId="news-tab"
                      className="absolute inset-0 rounded-lg bg-card shadow-sm"
                      transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
                    />
                  )}
                  <Icon className="relative size-3.5" />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            {!feed.loading && !feed.error && (
              <p className="text-[0.8rem] text-muted-foreground tabular-nums">
                {feed.total}{" "}
                {tab === "saved"
                  ? "saved"
                  : query
                    ? feed.total === 1
                      ? "result"
                      : "results"
                    : feed.total === 1
                      ? "story"
                      : "stories"}
              </p>
            )}
          </div>

          {/* Category chips */}
          {tab === "latest" && (
            <div className="mt-4 no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {[null, ...filters.categories].map((c) => (
                <button
                  key={c ?? "all"}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={category === c}
                  className={cn(
                    "shrink-0 rounded-lg px-3 py-1.5 text-[0.8rem] font-medium transition-colors",
                    category === c
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {c ?? "All"}
                </button>
              ))}
            </div>
          )}

          {/* Mobile source toggles (desktop has them in the sidebar) */}
          {tab === "latest" && (
            <div className="mt-2 no-scrollbar flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
              {enabledSources.map((s) => (
                <SourceChip
                  key={s.id}
                  id={s.id}
                  name={s.name}
                  active={sources.includes(s.id)}
                  onClick={() => toggleSource(s.id)}
                />
              ))}
            </div>
          )}

          {/* Search banner */}
          {tab === "latest" && query && (
            <SearchBanner query={query} search={feed.search} loading={feed.loading} onClear={clearSearch} />
          )}

          {/* Feed */}
          <div className="mt-4">
            {feed.loading ? (
              <div className="space-y-3">
                {searching && <SearchingNotice sources={sources.length ? sources : enabledSources.map((s) => s.id)} />}
                {Array.from({ length: 3 }, (_, i) => (
                  <NewsCardSkeleton key={i} />
                ))}
              </div>
            ) : feed.error ? (
              <EmptyState
                icon={<AlertTriangle />}
                title="Couldn't load stories"
                body={feed.error}
                action={<Button onClick={feed.reload}>Try again</Button>}
              />
            ) : feed.items.length === 0 ? (
              <FeedEmpty
                tab={tab}
                query={query}
                hasFilters={hasFilters}
                refreshing={refreshing}
                onClearFilters={clearFilters}
                onClearSearch={clearSearch}
                onRefresh={refresh}
                onSeeLatest={() => setTab("latest")}
              />
            ) : (
              <>
                <div className="space-y-3">
                  <AnimatePresence initial={false} mode="popLayout">
                    {feed.items.map((a) => (
                      <NewsCard key={a.id} article={a} highlight={query} onToggleSave={(x) => setSaved(x, !x.is_saved)} />
                    ))}
                  </AnimatePresence>
                </div>
                <LoadMore hasMore={feed.hasMore} loading={feed.loadingMore} onLoad={feed.loadMore} />
              </>
            )}
          </div>
        </section>

        {/* Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {tab === "latest" && (
              <SidebarBlock title="Sources" action={sources.length ? { label: "All", onClick: () => setSources([]) } : undefined}>
                <div className="space-y-1">
                  {enabledSources.map((s) => {
                    const active = sources.length === 0 || sources.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSource(s.id)}
                        aria-pressed={sources.includes(s.id)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[0.85rem] transition-colors hover:bg-muted",
                          active ? "text-foreground" : "text-muted-foreground/70",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-6 items-center justify-center rounded-md text-[0.6rem] font-bold transition-opacity",
                            SOURCE_META[s.id].badge,
                            !active && "opacity-35",
                          )}
                        >
                          {SOURCE_META[s.id].short}
                        </span>
                        {s.name}
                        {sources.includes(s.id) && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
                      </button>
                    );
                  })}
                </div>
              </SidebarBlock>
            )}

            <div className="rounded-2xl border bg-card p-4 text-[0.8rem] text-muted-foreground shadow-card">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="size-3.5 text-primary" /> How this works
              </p>
              <p className="mt-2 leading-relaxed">
                The feed shows stories Mandy has already collected. <span className="text-foreground">Search</span> goes out live
                to every source for anything new, so it takes a few seconds.
              </p>
              <p className="mt-2">
                Press <kbd className="rounded border px-1 font-mono text-[0.7rem]">/</kbd> to search.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function RunStatus({ run, refreshing }: { run: ReturnType<typeof useRefresh>["run"]; refreshing: boolean }) {
  if (refreshing)
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-muted-foreground">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
        Collecting
      </span>
    );
  const when = run?.finished_at ?? null;
  if (!when) return null;
  return (
    <span className="text-[0.8rem] text-muted-foreground max-sm:hidden" title={new Date(when).toLocaleString()}>
      Updated {timeAgo(when)}
    </span>
  );
}

function SourceChip({ id, name, active, onClick }: { id: NewsSource; name: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] transition-colors",
        active ? "border-primary/40 bg-primary-soft text-accent-foreground" : "bg-card text-muted-foreground",
      )}
    >
      <span className={cn("size-2 rounded-full", SOURCE_META[id].dot)} />
      {name}
    </button>
  );
}

function SidebarBlock({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-2.5">
        <h2 className="text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">{title}</h2>
        {action && (
          <button type="button" onClick={action.onClick} className="text-[0.75rem] font-medium text-primary hover:underline">
            {action.label}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function SearchBanner({
  query,
  search,
  loading,
  onClear,
}: {
  query: string;
  search: ReturnType<typeof useNewsFeed>["search"];
  loading: boolean;
  onClear: () => void;
}) {
  const names = (ids: string[]) => ids.map((id) => SOURCE_META[id as NewsSource]?.label ?? id).join(", ");
  return (
    <div className="mt-4 rounded-xl border border-primary/20 bg-primary-soft/50 px-3.5 py-2.5 text-[0.85rem]">
      <div className="flex items-center gap-2">
        <Search className="size-3.5 shrink-0 text-accent-foreground" />
        <p className="min-w-0 flex-1 truncate">
          {loading ? "Searching for" : "Results for"} <span className="font-semibold">“{query}”</span>
          {!loading && search && search.sources_searched.length > 0 && (
            <span className="text-muted-foreground"> · live from {names(search.sources_searched)}</span>
          )}
        </p>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.8rem] font-medium text-accent-foreground hover:bg-primary-soft"
        >
          <X className="size-3.5" /> Clear
        </button>
      </div>
      {!loading && !!search?.errors.length && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[0.8rem] text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
          {names(search.errors.map((e) => e.source))} didn&apos;t respond, so these results come from the other sources.
        </p>
      )}
    </div>
  );
}

function SearchingNotice({ sources }: { sources: NewsSource[] }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed bg-card/60 px-4 py-3.5" role="status">
      <div className="flex -space-x-1.5">
        {sources.map((s, i) => (
          <motion.span
            key={s}
            className={cn(
              "flex size-6 items-center justify-center rounded-md text-[0.55rem] font-bold ring-2 ring-card",
              SOURCE_META[s].badge,
            )}
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          >
            {SOURCE_META[s].short}
          </motion.span>
        ))}
      </div>
      <p className="text-[0.85rem] text-muted-foreground">
        Searching {sources.length === 1 ? SOURCE_META[sources[0]].label : "every source"} for fresh stories…
      </p>
    </div>
  );
}

function LoadMore({ hasMore, loading, onLoad }: { hasMore: boolean; loading: boolean; onLoad: () => void }) {
  const sentinel = useRef<HTMLDivElement>(null);

  // Load the next page a little before the end comes into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onLoad(), { rootMargin: "600px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoad]);

  if (!hasMore) return <p className="py-10 text-center text-[0.8rem] text-muted-foreground">You&apos;re all caught up</p>;

  return (
    <div ref={sentinel} className="flex justify-center py-8">
      <Button variant="ghost" onClick={onLoad} disabled={loading}>
        {loading && <Loader2 className="animate-spin" />}
        {loading ? "Loading…" : "Load more"}
      </Button>
    </div>
  );
}

function FeedEmpty(props: {
  tab: "latest" | "saved";
  query: string;
  hasFilters: boolean;
  refreshing: boolean;
  onClearFilters: () => void;
  onClearSearch: () => void;
  onRefresh: () => void;
  onSeeLatest: () => void;
}) {
  if (props.tab === "saved")
    return (
      <EmptyState
        icon={<Bookmark />}
        title="Nothing saved yet"
        body="Tap the bookmark on any story to keep it here for later."
        action={
          <Button variant="outline" onClick={props.onSeeLatest}>
            Browse latest
          </Button>
        }
      />
    );
  if (props.query)
    return (
      <EmptyState
        icon={<SearchX />}
        title={`No results for “${props.query}”`}
        body={props.hasFilters ? "Try removing a filter or using a broader term." : "Try a broader term or a different spelling."}
        action={
          props.hasFilters ? (
            <Button variant="outline" onClick={props.onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button variant="outline" onClick={props.onClearSearch}>
              Clear search
            </Button>
          )
        }
      />
    );
  if (props.hasFilters)
    return (
      <EmptyState
        icon={<SearchX />}
        title="Nothing matches these filters"
        body="Try another category or source."
        action={
          <Button variant="outline" onClick={props.onClearFilters}>
            Clear filters
          </Button>
        }
      />
    );
  return (
    <EmptyState
      icon={<Newspaper />}
      title="No stories yet"
      body="Collect the latest from every source, or search for a topic above."
      action={
        <Button onClick={props.onRefresh} disabled={props.refreshing}>
          <RefreshCw className={cn(props.refreshing && "animate-spin")} />
          {props.refreshing ? "Collecting…" : "Collect stories"}
        </Button>
      }
    />
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-14 text-center"
    >
      <div className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-accent-foreground [&_svg]:size-5">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}
