"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Inbox,
  Loader2,
  Lock,
  MailSearch,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, toQuery } from "@/lib/api";
import { cn } from "@/utils/cn";
import { getMail, GMAIL_CONNECT_URL, type JobEmail, type MailCategory } from "../api";
import { usePush } from "../push";
import { useMailFeed } from "../use-mail-feed";
import { useMailStatus } from "../use-mail-status";
import { useMailSummary } from "../use-mail-summary";
import { announceMailChanged, CATEGORIES, CATEGORY_META, timeAgo } from "../utils";
import { MailCard, MailCardSkeleton } from "./MailCard";
import { NotificationSettings, pushErrorText } from "./NotificationSettings";

export type MailInitialState = {
  category: MailCategory | null;
  unread: boolean;
  /** Email to open, from a notification link. */
  openId: number | null;
  /** Outcome of the Gmail OAuth redirect. */
  gmail: "connected" | "error" | null;
  reason: string | null;
};

const CONNECT_ERRORS: Record<string, string> = {
  denied: "Google access wasn't granted, so Mandy can't read your job mail.",
  invalid_state: "That sign-in link expired. Please try connecting again.",
  wrong_account: "Connect the same Google account you sign in to Mandy with.",
  no_refresh_token: "Google didn't grant lasting access. Try again and accept every permission.",
  failed: "Google didn't respond as expected. Please try again.",
};

const PROMPT_DISMISSED_KEY = "mandy:push-prompt-dismissed";
const noopSubscribe = () => () => {};

export function MailScreen({ initial }: { initial: MailInitialState }) {
  const [category, setCategory] = useState(initial.category);
  const [unread, setUnread] = useState(initial.unread);
  const [openId, setOpenId] = useState<number | null>(initial.openId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pendingFocus = useRef<number | null>(initial.openId);

  const feed = useMailFeed({ category, unread });
  const summary = useMailSummary();
  const push = usePush();
  const { refresh } = feed;

  const onSynced = useCallback(() => {
    refresh();
    announceMailChanged();
  }, [refresh]);
  const mail = useMailStatus(onSynced);
  const { recheck } = mail;

  // OAuth result from the callback redirect: tell the user, then clean the URL.
  useEffect(() => {
    if (initial.gmail === "connected") {
      toast.success("Gmail connected", { description: "Mandy is reading your last two weeks of job mail…" });
      void recheck();
    } else if (initial.gmail === "error") {
      toast.error("Couldn't connect Gmail", {
        description: CONNECT_ERRORS[initial.reason ?? ""] ?? CONNECT_ERRORS.failed,
        duration: 10_000,
      });
    }
  }, [initial.gmail, initial.reason, recheck]);

  // Keep filters in the URL (shareable, refresh-safe) without a navigation.
  useEffect(() => {
    const qs = toQuery({ category, unread: unread ? 1 : null, id: openId });
    window.history.replaceState(window.history.state, "", `/mail${qs}`);
  }, [category, unread, openId]);

  // A push arrived while the page is open: show it without a reload.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "job-mail") refresh();
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [refresh]);

  // Opened from a notification (?id=): make sure that email is in the list, open it and scroll to it.
  const { insert, setRead, loading, items } = feed;
  useEffect(() => {
    const id = pendingFocus.current;
    if (id === null || loading) return;
    const found = items.find((m) => m.id === id);
    if (found) {
      pendingFocus.current = null;
      void setRead(found, true);
      requestAnimationFrame(() =>
        document.getElementById(`mail-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
      return;
    }
    const controller = new AbortController();
    getMail(id, controller.signal)
      .then(insert)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) {
          pendingFocus.current = null;
          setOpenId(null);
        }
      });
    return () => controller.abort();
  }, [items, loading, insert, setRead]);

  const toggle = (email: JobEmail) => {
    const opening = openId !== email.id;
    setOpenId(opening ? email.id : null);
    if (opening) void setRead(email, true);
  };

  const status = mail.status;

  if (mail.loading) return <ScreenShell><ListSkeleton /></ScreenShell>;
  if (mail.error && !status)
    return (
      <ScreenShell>
        <EmptyState
          icon={<AlertTriangle />}
          title="Couldn't reach Mandy"
          body={mail.error}
          action={<Button onClick={() => void recheck()}>Try again</Button>}
        />
      </ScreenShell>
    );
  if (!status?.connected || status.status === "reauth_required")
    return (
      <ScreenShell>
        <ConnectGmail reconnect={status?.status === "reauth_required"} />
      </ScreenShell>
    );

  const counts = summary?.by_category ?? {};
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <ScreenShell
      actions={
        <>
          <SyncStatus syncing={mail.syncing} lastSynced={status.last_synced_at} error={status.last_error} />
          <Button
            variant="outline"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-label="Notification settings"
            className="lg:hidden"
          >
            {push.state === "on" ? <BellRing /> : <Bell />}
          </Button>
          <Button variant="outline" onClick={() => void mail.sync()} disabled={mail.syncing} aria-label="Check Gmail now">
            <RefreshCw className={cn(mail.syncing && "animate-spin")} />
            <span className="max-sm:hidden">{mail.syncing ? "Checking…" : "Check now"}</span>
          </Button>
        </>
      }
    >
      <PushPrompt push={push} />

      {/* Mobile notification settings */}
      <AnimatePresence initial={false}>
        {settingsOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden lg:hidden"
          >
            <div className="mt-4 rounded-2xl border bg-card p-4 shadow-card">
              <NotificationSettings push={push} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Job emails" className="min-w-0">
          {/* Category chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            <Chip active={category === null} onClick={() => setCategory(null)} label="All" count={total} />
            {CATEGORIES.map((c) => (
              <Chip
                key={c}
                active={category === c}
                onClick={() => setCategory(category === c ? null : c)}
                label={CATEGORY_META[c].label}
                count={counts[c] ?? 0}
                dot={CATEGORY_META[c].dot}
              />
            ))}
          </div>

          {/* Unread filter + count + mark all */}
          <div className="mt-3 flex items-center justify-between gap-3">
            <div role="tablist" aria-label="Show" className="inline-flex rounded-xl bg-muted p-1">
              {([false, true] as const).map((value) => (
                <button
                  key={String(value)}
                  role="tab"
                  type="button"
                  aria-selected={unread === value}
                  onClick={() => setUnread(value)}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.85rem] font-medium transition-colors",
                    unread === value ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {unread === value && (
                    <motion.span
                      layoutId="mail-tab"
                      className="absolute inset-0 rounded-lg bg-card shadow-sm"
                      transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
                    />
                  )}
                  <span className="relative">{value ? "Unread" : "Everything"}</span>
                  {value && feed.unread > 0 && (
                    <span className="relative rounded-full bg-primary px-1.5 text-[0.7rem] text-primary-foreground tabular-nums">
                      {feed.unread}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {feed.unread > 0 && (
              <Button variant="ghost" size="sm" onClick={() => void feed.markAllRead()}>
                <CheckCheck /> <span className="max-sm:hidden">Mark all read</span>
              </Button>
            )}
          </div>

          <div className="mt-4">
            {feed.loading ? (
              <ListSkeleton />
            ) : feed.error ? (
              <EmptyState
                icon={<AlertTriangle />}
                title="Couldn't load your job mail"
                body={feed.error}
                action={<Button onClick={feed.reload}>Try again</Button>}
              />
            ) : feed.items.length === 0 ? (
              <ListEmpty
                category={category}
                unread={unread}
                syncing={mail.syncing}
                neverSynced={!status.last_synced_at}
                onShowAll={() => {
                  setCategory(null);
                  setUnread(false);
                }}
              />
            ) : (
              <>
                <div className="space-y-3">
                  <AnimatePresence initial={false} mode="popLayout">
                    {feed.items.map((e) => (
                      <div key={e.id} id={`mail-${e.id}`}>
                        <MailCard email={e} open={openId === e.id} onToggle={toggle} onSetRead={setRead} />
                      </div>
                    ))}
                  </AnimatePresence>
                </div>
                <LoadMore hasMore={feed.hasMore} loading={feed.loadingMore} onLoad={feed.loadMore} />
              </>
            )}
          </div>
        </section>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            <div className="rounded-2xl border bg-card p-4 shadow-card">
              <h2 className="mb-3 flex items-center gap-1.5 text-[0.85rem] font-semibold">
                <Bell className="size-4 text-primary" /> Notifications
              </h2>
              <NotificationSettings push={push} />
            </div>
            <HowItWorks email={status.email} />
          </div>
        </aside>
      </div>
    </ScreenShell>
  );
}

function ScreenShell({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
      <div className="flex items-start justify-between gap-4 sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">Job mail</p>
          <h1 className="mt-1.5 text-2xl font-semibold sm:text-3xl">Your job search inbox</h1>
          <p className="mt-1.5 max-w-xl text-muted-foreground">
            Applications, interviews, tests and offers from Gmail, sorted by Mandy&apos;s local AI.
          </p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

function SyncStatus({ syncing, lastSynced, error }: { syncing: boolean; lastSynced: string | null; error: string | null }) {
  if (syncing)
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-muted-foreground max-sm:hidden" role="status">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
        Reading Gmail
      </span>
    );
  if (error)
    return (
      <span className="inline-flex items-center gap-1 text-[0.8rem] text-destructive max-sm:hidden" title={error}>
        <AlertTriangle className="size-3.5" /> Last check failed
      </span>
    );
  if (!lastSynced) return null;
  return (
    <span className="text-[0.8rem] text-muted-foreground max-sm:hidden" title={new Date(lastSynced).toLocaleString()}>
      Checked {timeAgo(lastSynced)}
    </span>
  );
}

function Chip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.8rem] font-medium transition-colors",
        active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {dot && <span className={cn("size-2 rounded-full", dot)} aria-hidden />}
      {label}
      <span className={cn("tabular-nums", active ? "text-background/70" : "text-muted-foreground/70")}>{count}</span>
    </button>
  );
}

function ConnectGmail({ reconnect }: { reconnect: boolean }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-8 grid gap-6 rounded-2xl border bg-card p-6 shadow-card sm:p-8 md:grid-cols-[1fr_auto] md:items-center"
    >
      <div>
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-accent-foreground">
          <MailSearch className="size-5" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">{reconnect ? "Reconnect Gmail" : "Connect Gmail"}</h2>
        <p className="mt-1.5 max-w-lg text-muted-foreground">
          {reconnect
            ? "Google access expired or was removed, so Mandy has stopped checking your inbox. Reconnect to pick up where it left off."
            : "Mandy will watch your inbox for job mail: application confirmations, interview invites, coding tests, offers and rejections, and tell you the moment something important lands."}
        </p>
        <ul className="mt-4 space-y-1.5 text-[0.85rem] text-muted-foreground">
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" /> Read-only: Mandy can never send, delete or change mail
          </li>
          <li className="flex items-center gap-2">
            <Lock className="size-4 text-primary" /> Only job emails are kept, and never their full text
          </li>
          <li className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Sorted by a local AI model. Your mail never goes to an AI service
          </li>
        </ul>
      </div>
      <Button size="lg" onClick={() => window.location.assign(GMAIL_CONNECT_URL)} className="justify-self-start">
        <MailSearch /> {reconnect ? "Reconnect Gmail" : "Connect Gmail"}
      </Button>
    </motion.section>
  );
}

/** One-time nudge to turn on push, shown only when it can actually be turned on here. */
function PushPrompt({ push }: { push: ReturnType<typeof usePush> }) {
  const [dismissedNow, setDismissedNow] = useState(false);
  // localStorage is browser-only: report "dismissed" on the server so the banner never flashes.
  const dismissedBefore = useSyncExternalStore(
    noopSubscribe,
    () => localStorage.getItem(PROMPT_DISMISSED_KEY) === "1",
    () => true,
  );

  if (dismissedNow || dismissedBefore || push.state !== "off") return null;
  const dismiss = () => {
    localStorage.setItem(PROMPT_DISMISSED_KEY, "1");
    setDismissedNow(true);
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/25 bg-primary-soft/50 p-4"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-card text-primary">
        <BellRing className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">Get notified about interviews and offers?</p>
        <p className="text-[0.85rem] text-muted-foreground">Mandy pings you the moment important job mail arrives.</p>
      </div>
      <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-end">
        <Button variant="ghost" size="sm" onClick={dismiss}>
          Not now
        </Button>
        <Button
          size="sm"
          disabled={push.busy}
          onClick={async () => {
            try {
              await push.enable();
              toast.success("Notifications are on");
              dismiss();
            } catch (e) {
              toast.error(pushErrorText(e));
            }
          }}
        >
          {push.busy && <Loader2 className="animate-spin" />} Turn on
        </Button>
      </div>
    </motion.div>
  );
}

function HowItWorks({ email }: { email: string | null }) {
  return (
    <div className="rounded-2xl border bg-card p-4 text-[0.8rem] text-muted-foreground shadow-card">
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <Sparkles className="size-3.5 text-primary" /> How this works
      </p>
      <p className="mt-2 leading-relaxed">
        Mandy checks <span className="text-foreground">{email ?? "your Gmail"}</span> every few minutes. A local AI model
        decides which emails are about your job search and what kind they are. Everything else is ignored.
      </p>
      <p className="mt-2">Opening an email here marks it read in Mandy only. Gmail stays untouched.</p>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-6 space-y-3">
      {Array.from({ length: 4 }, (_, i) => (
        <MailCardSkeleton key={i} />
      ))}
    </div>
  );
}

function ListEmpty(props: {
  category: MailCategory | null;
  unread: boolean;
  syncing: boolean;
  neverSynced: boolean;
  onShowAll: () => void;
}) {
  if (props.syncing && props.neverSynced)
    return (
      <EmptyState
        icon={<Loader2 className="animate-spin" />}
        title="Reading your inbox…"
        body="Mandy is going through the last two weeks of Gmail. This takes a minute or two the first time."
      />
    );
  if (props.unread)
    return (
      <EmptyState
        icon={<CheckCheck />}
        title="All caught up"
        body={props.category ? `No unread ${CATEGORY_META[props.category].label.toLowerCase()} emails.` : "No unread job mail."}
        action={
          <Button variant="outline" onClick={props.onShowAll}>
            Show everything
          </Button>
        }
      />
    );
  if (props.category)
    return (
      <EmptyState
        icon={<Inbox />}
        title={`No ${CATEGORY_META[props.category].label.toLowerCase()} emails`}
        body={CATEGORY_META[props.category].empty}
        action={
          <Button variant="outline" onClick={props.onShowAll}>
            Show everything
          </Button>
        }
      />
    );
  return (
    <EmptyState
      icon={<Inbox />}
      title="No job mail yet"
      body="When applications, interviews or offers reach your Gmail, they'll show up here."
    />
  );
}

function LoadMore({ hasMore, loading, onLoad }: { hasMore: boolean; loading: boolean; onLoad: () => void }) {
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onLoad(), { rootMargin: "600px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoad]);

  if (!hasMore) return <p className="py-10 text-center text-[0.8rem] text-muted-foreground">That&apos;s everything</p>;

  return (
    <div ref={sentinel} className="flex justify-center py-8">
      <Button variant="ghost" onClick={onLoad} disabled={loading}>
        {loading && <Loader2 className="animate-spin" />}
        {loading ? "Loading…" : "Load more"}
      </Button>
    </div>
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
      className="mt-6 flex flex-col items-center rounded-2xl border border-dashed px-6 py-14 text-center"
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
