"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError, isAbort } from "@/lib/api";
import { getRefreshStatus, startRefresh, type CollectionRun } from "./api";

const POLL_MS = 3000;

/**
 * Latest collection run plus a `refresh()` that starts a new one and polls until it finishes.
 * `onFinished` runs once a run started (or found running) here completes, so the feed can reload.
 */
export function useRefresh(onFinished: (run: CollectionRun) => void) {
  const [run, setRun] = useState<CollectionRun | null>(null);
  const [starting, setStarting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finished = useRef(onFinished);

  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  const poll = useCallback(() => {
    const tick = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        try {
          const latest = await getRefreshStatus();
          setRun(latest);
          if (latest.status === "running") tick();
          else finished.current(latest);
        } catch {
          tick();
        }
      }, POLL_MS);
    };
    tick();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getRefreshStatus(controller.signal)
      .then((latest) => {
        setRun(latest);
        if (latest.status === "running") poll();
      })
      .catch((e) => {
        if (!isAbort(e) && !(e instanceof ApiError && e.status === 404)) console.warn(e);
      });
    return () => {
      controller.abort();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poll]);

  const refresh = useCallback(async () => {
    setStarting(true);
    try {
      setRun(await startRefresh());
      toast("Collecting fresh stories…", { description: "This takes a minute. Keep reading meanwhile." });
      poll();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast("A refresh is already running");
        poll();
      } else {
        toast.error(e instanceof ApiError ? e.message : "Couldn't start a refresh");
      }
    } finally {
      setStarting(false);
    }
  }, [poll]);

  return { run, refreshing: starting || run?.status === "running", refresh };
}
