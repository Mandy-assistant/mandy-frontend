"use client";

import { useEffect, useState } from "react";
import { isAbort } from "@/lib/api";
import { getMailSummary, type MailSummary } from "./api";
import { MAIL_CHANGED_EVENT } from "./utils";

/**
 * Unread count and per-category totals. Refreshes when the tab becomes visible again, when the
 * service worker reports a new push, and when the mail page changes read state.
 */
export function useMailSummary() {
  const [summary, setSummary] = useState<MailSummary | null>(null);

  useEffect(() => {
    let controller = new AbortController();
    const load = () => {
      controller.abort();
      controller = new AbortController();
      getMailSummary(controller.signal)
        .then(setSummary)
        .catch((e) => {
          if (!isAbort(e)) setSummary(null);
        });
    };
    const onVisible = () => document.visibilityState === "visible" && load();
    const onWorkerMessage = (e: MessageEvent) => e.data?.type === "job-mail" && load();

    load();
    window.addEventListener(MAIL_CHANGED_EVENT, load);
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onWorkerMessage);
    return () => {
      controller.abort();
      window.removeEventListener(MAIL_CHANGED_EVENT, load);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onWorkerMessage);
    };
  }, []);

  return summary;
}
