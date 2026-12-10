"use client";

import { useCallback, useEffect, useState } from "react";
import { isIOS, isStandalone } from "@/components/pwa/pwa";
import { ApiError } from "@/lib/api";
import { deletePushSubscription, getPushPublicKey, savePushSubscription } from "./api";

/**
 * - unsupported: the browser has no Web Push.
 * - no-worker: no service worker yet. It is only registered in production builds
 *   (`npm run build && npm start`), so dev servers land here.
 * - needs-install: iPhone/iPad Safari only allows push for the app added to the Home Screen (iOS 16.4+).
 * - denied: the user blocked notifications; only browser settings can undo that.
 */
export type PushState = "loading" | "unsupported" | "no-worker" | "needs-install" | "denied" | "off" | "on";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** The VAPID public key (base64url) as the bytes `applicationServerKey` wants. */
function keyBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/**
 * The worker registration. In production PwaProvider registers it right after load, so wait briefly
 * for it to become ready instead of reporting "no worker" during that race. Dev never registers one.
 */
async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing || process.env.NODE_ENV !== "production") return existing;
  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 10_000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

async function readState(): Promise<{ state: PushState; subscription: PushSubscription | null }> {
  if (isIOS() && !isStandalone()) return { state: "needs-install", subscription: null };
  if (!supported()) return { state: "unsupported", subscription: null };
  if (Notification.permission === "denied") return { state: "denied", subscription: null };
  const reg = await registration();
  if (!reg) return { state: "no-worker", subscription: null };
  const subscription = await reg.pushManager.getSubscription();
  return { state: subscription && Notification.permission === "granted" ? "on" : "off", subscription };
}

const safeReadState = () =>
  readState().catch(() => ({ state: "unsupported" as PushState, subscription: null as PushSubscription | null }));

export class PushError extends Error {}

/** Must run from a click: browsers only show the permission prompt for a user gesture. */
export async function enablePush() {
  if (!supported()) throw new PushError("This browser doesn't support notifications.");
  const reg = await registration();
  if (!reg) throw new PushError("Notifications work in the installed app (production build).");

  let key: string;
  try {
    key = (await getPushPublicKey()).public_key;
  } catch (e) {
    if (e instanceof ApiError && e.status === 503) throw new PushError("Notifications aren't set up on the server yet.");
    throw e;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new PushError(permission === "denied" ? "Notifications are blocked for Mandy." : "Notifications weren't allowed.");
  }

  let subscription = await reg.pushManager.getSubscription();
  // A subscription made with an old server key can't receive our pushes: replace it.
  const current = subscription?.options.applicationServerKey;
  if (subscription && current && !sameKey(new Uint8Array(current), keyBytes(key))) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  await savePushSubscription(subscription.toJSON());
}

export async function disablePush() {
  const reg = supported() ? await registration() : undefined;
  const subscription = await reg?.pushManager.getSubscription();
  if (!subscription) return;
  await deletePushSubscription(subscription.endpoint).catch(() => undefined);
  await subscription.unsubscribe();
}

const sameKey = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Current push state, with enable/disable that keep it in sync. */
export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const next = await safeReadState();
    setState(next.state);
  }, []);

  useEffect(() => {
    let active = true;
    void safeReadState().then(({ state: s, subscription }) => {
      if (!active) return;
      setState(s);
      // Re-send an existing subscription once per visit (idempotent) so the server always has it.
      if (s === "on" && subscription) void savePushSubscription(subscription.toJSON()).catch(() => undefined);
    });
    return () => {
      active = false;
    };
  }, []);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      try {
        await action();
      } finally {
        setBusy(false);
        await refresh();
      }
    },
    [refresh],
  );

  return {
    state,
    busy,
    enable: () => run(enablePush),
    disable: () => run(disablePush),
  };
}
