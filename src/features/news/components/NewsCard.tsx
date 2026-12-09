"use client";

import { motion } from "motion/react";
import {
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/utils/cn";
import type { Article } from "../api";
import { blurb, compact, discussionUrl, hostname, SOURCE_META, sourceDetail, timeAgo } from "../utils";

type Props = {
  article: Article;
  onToggleSave: (article: Article) => void;
  /** Highlights matches of the active search in the title. */
  highlight?: string;
};

export function NewsCard({ article: a, onToggleSave, highlight }: Props) {
  const [open, setOpen] = useState(false);
  const meta = SOURCE_META[a.source] ?? SOURCE_META.rss;
  const text = blurb(a);
  const thread = discussionUrl(a);
  const host = hostname(a.url);
  const detail = sourceDetail(a);
  const readingTime = a.extra?.reading_time_minutes;
  const hasInsights = !!a.takeaways?.length || !!a.why_useful;

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="group relative rounded-2xl border bg-card p-4 shadow-card transition-colors hover:border-primary/25 sm:p-5"
    >
      {/* Byline */}
      <div className="flex items-center gap-2.5 text-[0.8rem] text-muted-foreground">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg text-[0.65rem] font-bold tracking-tight",
            meta.badge,
          )}
          aria-hidden
        >
          {meta.short}
        </span>
        <p className="min-w-0 truncate">
          <span className="font-medium text-foreground">{a.source_name || meta.label}</span>
          {(detail ?? host) && <span> · {detail ?? host}</span>}
          {a.published_at && (
            <time dateTime={a.published_at} title={new Date(a.published_at).toLocaleString()}>
              {" "}
              · {timeAgo(a.published_at)}
            </time>
          )}
        </p>
        <span className="ml-auto shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
          {a.category}
        </span>
      </div>

      {/* Headline: the whole card's primary link */}
      <h2 className="mt-3 text-[1.05rem] leading-snug font-semibold tracking-tight sm:text-lg">
        <a
          href={a.url}
          target="_blank"
          rel="noopener noreferrer"
          className="decoration-primary/40 underline-offset-4 transition-colors outline-none group-hover:text-primary hover:underline focus-visible:underline"
        >
          <Highlight text={a.title} term={highlight} />
        </a>
      </h2>

      {text && (
        <p className="mt-2 line-clamp-3 text-[0.9rem] leading-relaxed text-muted-foreground">
          {a.summary && (
            <span className="mr-1.5 inline-flex translate-y-[-1px] items-center gap-1 rounded-md bg-primary-soft px-1.5 py-px align-middle text-[0.65rem] font-semibold tracking-wide text-accent-foreground uppercase">
              <Sparkles className="size-3" /> AI
            </span>
          )}
          {text}
        </p>
      )}

      {/* AI insights */}
      {hasInsights && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 rounded-md text-[0.8rem] font-medium text-accent-foreground transition-colors hover:text-primary"
          >
            <Lightbulb className="size-3.5" />
            {open ? "Hide insights" : `Key takeaways${a.takeaways?.length ? ` (${a.takeaways.length})` : ""}`}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
          <motion.div
            initial={false}
            animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-3 rounded-xl bg-muted/60 p-3.5 text-[0.85rem]">
              {!!a.takeaways?.length && (
                <ul className="space-y-1.5">
                  {a.takeaways.map((t) => (
                    <li key={t} className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
              {a.why_useful && (
                <p className="border-l-2 border-primary/40 pl-3 text-muted-foreground">
                  <span className="font-medium text-foreground">Why it matters: </span>
                  {a.why_useful}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Tags */}
      {a.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {a.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="text-[0.75rem] text-muted-foreground">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 flex items-center gap-1 border-t pt-3 text-[0.8rem] text-muted-foreground">
        {a.points > 0 && (
          <span className="inline-flex items-center gap-1 px-1.5 tabular-nums" title={`${a.points} points`}>
            <ArrowUp className="size-3.5" /> {compact(a.points)}
          </span>
        )}
        {(a.comments > 0 || thread) && (
          <a
            href={thread ?? a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 tabular-nums transition-colors hover:bg-muted hover:text-foreground"
            title="Open discussion"
          >
            <MessageSquare className="size-3.5" /> {compact(a.comments)}
          </a>
        )}
        {typeof readingTime === "number" && readingTime > 0 && (
          <span className="inline-flex items-center gap-1 px-1.5">
            <Clock className="size-3.5" /> {readingTime} min read
          </span>
        )}

        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleSave(a)}
            aria-pressed={a.is_saved}
            aria-label={a.is_saved ? "Remove from saved" : "Save for later"}
            title={a.is_saved ? "Saved" : "Save for later"}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-muted",
              a.is_saved ? "text-primary" : "hover:text-foreground",
            )}
          >
            <motion.span key={String(a.is_saved)} initial={{ scale: 0.6 }} animate={{ scale: 1 }}>
              {a.is_saved ? <BookmarkCheck className="size-4 fill-primary/15" /> : <Bookmark className="size-4" />}
            </motion.span>
          </button>
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open article in a new tab"
            className="inline-flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
    </motion.article>
  );
}

function Highlight({ text, term }: { text: string; term?: string }) {
  const q = term?.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="rounded-sm bg-primary-soft px-0.5 text-inherit">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function NewsCardSkeleton() {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-card sm:p-5" aria-hidden>
      <div className="flex items-center gap-2.5">
        <div className="size-7 animate-pulse rounded-lg bg-muted" />
        <div className="h-3 w-40 animate-pulse rounded bg-muted" />
        <div className="ml-auto h-5 w-16 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="mt-4 h-4 w-11/12 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-muted" />
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
      </div>
      <div className="mt-5 h-px bg-border" />
      <div className="mt-3 flex gap-3">
        <div className="h-3 w-10 animate-pulse rounded bg-muted" />
        <div className="h-3 w-10 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
