"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ExternalLink, Mail, MailOpen, Sparkles, Zap } from "lucide-react";
import type { Ref } from "react";
import { cn } from "@/utils/cn";
import type { JobEmail } from "../api";
import { blurb, CATEGORY_META, headline, initial, timeAgo } from "../utils";

type Props = {
  email: JobEmail;
  open: boolean;
  onToggle: (email: JobEmail) => void;
  onSetRead: (email: JobEmail, read: boolean) => void;
  ref?: Ref<HTMLElement>;
};

export function MailCard({ email: e, open, onToggle, onSetRead, ref }: Props) {
  const meta = CATEGORY_META[e.category];
  const Icon = meta.icon;
  const detailsId = `mail-${e.id}-details`;

  return (
    <motion.article
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={cn(
        "relative scroll-mt-24 rounded-2xl border bg-card shadow-card transition-colors",
        open ? "border-primary/30" : "hover:border-primary/25",
      )}
    >
      {/* The whole header toggles the details. */}
      <button
        type="button"
        onClick={() => onToggle(e)}
        aria-expanded={open}
        aria-controls={detailsId}
        className="flex w-full items-start gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40 sm:p-5"
      >
        <span className="relative shrink-0" aria-hidden>
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-sm font-semibold text-foreground">
            {initial(e)}
          </span>
          <span
            className={cn(
              "absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-md text-white ring-2 ring-card",
              meta.dot,
            )}
          >
            <Icon className="size-3" />
          </span>
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            {!e.is_read && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
            <span className={cn("min-w-0 truncate text-[0.95rem]", e.is_read ? "font-medium" : "font-semibold")}>
              {headline(e)}
            </span>
            <time
              dateTime={e.received_at}
              title={new Date(e.received_at).toLocaleString()}
              className="ml-auto shrink-0 text-[0.75rem] text-muted-foreground tabular-nums"
            >
              {timeAgo(e.received_at)}
            </time>
          </span>
          <span className={cn("mt-0.5 block truncate text-[0.85rem]", e.is_read ? "text-muted-foreground" : "text-foreground")}>
            {e.subject}
          </span>
          <span className="mt-1.5 line-clamp-2 block text-[0.85rem] text-muted-foreground">{blurb(e)}</span>
          <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded-full px-2 py-0.5 text-[0.7rem] font-medium", meta.badge)}>{meta.label}</span>
            {e.action_needed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[0.7rem] font-medium text-destructive">
                <Zap className="size-3" /> Action needed
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={detailsId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t px-4 pt-3.5 pb-4 text-[0.875rem] sm:px-5">
              {e.summary && (
                <p className="flex gap-2 rounded-xl bg-primary-soft/60 px-3 py-2.5 text-foreground">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>
                    {e.summary}
                    <span className="block text-[0.75rem] text-muted-foreground">
                      {e.category_source === "ai" ? "Summary and category by Mandy's local AI" : "Sorted by keyword rules"}
                    </span>
                  </span>
                </p>
              )}
              <p className="whitespace-pre-line text-muted-foreground">{e.snippet}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.8rem]">
                <dt className="text-muted-foreground">From</dt>
                <dd className="min-w-0 truncate">
                  {e.from_name ? `${e.from_name} · ` : ""}
                  <span className="text-muted-foreground">{e.from_email}</span>
                </dd>
                <dt className="text-muted-foreground">Received</dt>
                <dd>{new Date(e.received_at).toLocaleString()}</dd>
              </dl>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={e.gmail_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[0.85rem] font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  Open in Gmail <ExternalLink className="size-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => onSetRead(e, !e.is_read)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[0.85rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {e.is_read ? <Mail className="size-4" /> : <MailOpen className="size-4" />}
                  {e.is_read ? "Mark unread" : "Mark read"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export function MailCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-2xl border bg-card p-4 shadow-card sm:p-5" aria-hidden>
      <div className="size-10 shrink-0 animate-pulse rounded-xl bg-muted" />
      <div className="flex-1 space-y-2">
        <div className="flex gap-2">
          <div className="h-4 w-48 animate-pulse rounded bg-muted" />
          <div className="ml-auto h-3 w-12 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-24 animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  );
}
