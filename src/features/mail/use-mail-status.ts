"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError, isAbort } from "@/lib/api";
import { getMailStatus, startMailSync, type MailStatus } from "./api";

const POLL_MS = 3000;
const POLL_LIMIT_MS = 5 * 60_000; // a first backfill with local Ollama can take a few minutes

/**
 * Gmail connection status, plus `sync()` to check Gmail now. While a sync runs (started here, by
 * the OAuth callback, or by the cron), it polls until it finishes, then calls `onSynced`.
 */
export function useMailStatus(onSynced: () => void) {
  const [status, setStatus] = useState<MailStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const synced = useRef(onSynced);

  useEffect(() => {
    synced.current = onSynced;
  }, [onSynced]);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  /** Poll until the server says no sync is running (or the time limit passes). */
  const watch = useCallback(() => {
    stop();
    const deadline = Date.now() + POLL_LIMIT_MS;
    const tick = () => {
      timer.current = setTimeout(async () => {
        try {
          const next = await getMailStatus();
          setStatus(next);
          if (next.syncing && Date.now() < deadline) return tick();
          synced.current();
        } catch {
          if (Date.now() < deadline) tick();
        }
      }, POLL_MS);
    };
    tick();
  }, []);

  const load = useCallback(
    (signal?: AbortSignal) =>
      getMailStatus(signal)
        .then((next) => {
          setStatus(next);
          setError(null);
          if (next.syncing) watch();
          return next;
        })
        .catch((e) => {
          if (!isAbort(e)) setError(e instanceof ApiError ? e.message : "Couldn't check your Gmail connection");
          return null;
        }),
    [watch],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => {
      controller.abort();
      stop();
    };
  }, [load]);

  const sync = useCallback(async () => {
    setStarting(true);
    try {
      await startMailSync();
      setStatus((s) => (s ? { ...s, syncing: true } : s));
      watch();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && status?.status !== "reauth_required") {
        toast("Already checking Gmail…");
        watch();
      } else if (e instanceof ApiError && e.status === 429) {
        toast("Just checked", { description: "Mandy looked at your inbox moments ago." });
      } else {
        toast.error(e instanceof ApiError ? e.message : "Couldn't check Gmail");
      }
    } finally {
      setStarting(false);
    }
  }, [watch, status?.status]);

  return {
    status,
    error,
    loading: status === null && error === null,
    syncing: starting || !!status?.syncing,
    sync,
    /** Re-read status and keep polling if a sync is running (e.g. right after connecting). */
    recheck: load,
    watch,
  };
}
