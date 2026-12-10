"use client";

import { Bell, BellOff, BellRing, Loader2, Send, Share, SquarePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { cn } from "@/utils/cn";
import { getPreferences, savePreferences, sendTestPush, type MailCategory, type NotificationPreferences } from "../api";
import { PushError, type usePush } from "../push";
import { CATEGORIES, CATEGORY_META } from "../utils";

type Push = ReturnType<typeof usePush>;

export const pushErrorText = (e: unknown) =>
  e instanceof PushError || e instanceof ApiError ? e.message : "Couldn't turn on notifications.";

/** Push on/off for this device, which categories notify (all devices), and a test button. */
export function NotificationSettings({ push }: { push: Push }) {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getPreferences(controller.signal)
      .then(setPrefs)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const update = async (next: NotificationPreferences) => {
    const before = prefs;
    setPrefs(next);
    try {
      setPrefs(await savePreferences(next));
    } catch (e) {
      setPrefs(before);
      toast.error(e instanceof ApiError ? e.message : "Couldn't save your notification settings");
    }
  };

  const toggleCategory = (c: MailCategory) => {
    if (!prefs) return;
    const categories = prefs.categories.includes(c) ? prefs.categories.filter((x) => x !== c) : [...prefs.categories, c];
    void update({ ...prefs, categories });
  };

  const turnOn = async () => {
    try {
      await push.enable();
      if (prefs && !prefs.enabled) await update({ ...prefs, enabled: true });
      toast.success("Notifications are on", { description: "Send a test to make sure they arrive." });
    } catch (e) {
      toast.error(pushErrorText(e));
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const { sent } = await sendTestPush();
      if (sent) toast.success("Test sent", { description: "It should appear in a few seconds." });
      else toast.error("No device received it", { description: "Turn notifications off and on again on this device." });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Couldn't send a test notification");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4 text-[0.85rem]">
      <DeviceState push={push} onEnable={turnOn} />

      {push.state === "on" && (
        <Button variant="outline" size="sm" onClick={test} disabled={testing}>
          {testing ? <Loader2 className="animate-spin" /> : <Send />} Send a test
        </Button>
      )}

      <fieldset disabled={!prefs} aria-busy={!prefs} className={cn("space-y-1 transition-opacity", !prefs && "animate-pulse opacity-50")}>
        <legend className="mb-1.5 text-[0.7rem] font-semibold tracking-widest text-muted-foreground uppercase">
          Notify me about
        </legend>
        {CATEGORIES.map((c) => {
          const meta = CATEGORY_META[c];
          const checked = !!prefs?.categories.includes(c);
          return (
            <label
              key={c}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleCategory(c)}
                className="size-4 accent-[var(--primary)]"
              />
              <span className={cn("size-2 rounded-full", meta.dot)} aria-hidden />
              {meta.label}
            </label>
          );
        })}
        {prefs && !prefs.enabled && (
          <p className="px-2 pt-1 text-[0.8rem] text-muted-foreground">Paused for all devices. Turn on to resume.</p>
        )}
      </fieldset>
    </div>
  );
}

function DeviceState({ push, onEnable }: { push: Push; onEnable: () => void }) {
  switch (push.state) {
    case "loading":
      return <div className="h-16 animate-pulse rounded-xl bg-muted" />;
    case "on":
      return (
        <Row icon={<BellRing />} title="On for this device" body="Interviews, tests and offers reach you even when Mandy is closed.">
          <Button variant="ghost" size="sm" onClick={() => void push.disable()} disabled={push.busy}>
            Turn off
          </Button>
        </Row>
      );
    case "off":
      return (
        <Row icon={<Bell />} title="Off for this device" body="Get a notification the moment job mail arrives.">
          <Button size="sm" onClick={onEnable} disabled={push.busy}>
            {push.busy && <Loader2 className="animate-spin" />} Turn on
          </Button>
        </Row>
      );
    case "denied":
      return (
        <Row
          icon={<BellOff />}
          title="Blocked in this browser"
          body="Allow notifications for this site in your browser or system settings, then reload."
        />
      );
    case "needs-install":
      return (
        <Row icon={<Bell />} title="Add Mandy to your Home Screen first" body="On iPhone and iPad, notifications only work in the installed app.">
          <ol className="mt-2 space-y-1 text-muted-foreground">
            <li className="flex items-center gap-1.5">
              1. Tap <Share className="size-4 text-foreground" aria-label="Share" /> in Safari
            </li>
            <li className="flex items-center gap-1.5">
              2. Choose <SquarePlus className="size-4 text-foreground" aria-hidden />
              <b className="text-foreground">Add to Home Screen</b>, then open Mandy from there
            </li>
          </ol>
        </Row>
      );
    case "no-worker":
      return (
        <Row
          icon={<BellOff />}
          title="Available in the app build"
          body="Notifications need Mandy's service worker, which runs in the installed / production app, not the dev server."
        />
      );
    default:
      return <Row icon={<BellOff />} title="Not supported" body="This browser can't show notifications from web apps." />;
  }
}

function Row({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-background/60 p-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-foreground [&_svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-[0.8rem] text-muted-foreground">{body}</p>
        {children && <div className="mt-2">{children}</div>}
      </div>
    </div>
  );
}
