"use client";

import { Download, Share } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// The browser fires `beforeinstallprompt` once, early. Keep it in a tiny store so any screen can offer "Install".
let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

type InstallState = "installed" | "available" | "ios" | "unsupported";

const snapshot = (): InstallState => {
  if (installed || isStandalone()) return "installed";
  if (deferred) return "available";
  if (isIOS()) return "ios";
  return "unsupported";
};

export const useInstallState = () => useSyncExternalStore(subscribe, snapshot, () => "unsupported" as InstallState);

export const promptInstall = async () => {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  if (outcome === "accepted") installed = true;
  emit();
  return outcome === "accepted";
};

/**
 * Registers the service worker (production only, so dev never serves stale code), remembers the
 * install prompt, and offers a reload when a new version has been deployed.
 */
export const PwaProvider = () => {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallPromptEvent;
      emit();
    };
    const onInstalled = () => {
      installed = true;
      deferred = null;
      emit();
      toast.success("Mandy is installed", { description: "Open it from your home screen or dock." });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      // Reload only when the user accepted an update. The first install also fires `controllerchange`
      // (clients.claim), and reloading then would throw away whatever the user was doing.
      let updateAccepted = false;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!updateAccepted || reloading) return;
        reloading = true;
        window.location.reload();
      });
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          const offer = (worker: ServiceWorker) =>
            toast("A new version of Mandy is ready", {
              duration: Infinity,
              action: {
                label: "Reload",
                onClick: () => {
                  updateAccepted = true;
                  worker.postMessage("SKIP_WAITING");
                },
              },
            });
          if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
            });
          });
          // Look for a new deploy when the app comes back to the foreground.
          document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update());
        })
        .catch(() => undefined);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
};

/**
 * Header "Install" button. Shows only when the app can be installed: the browser's own install
 * dialog where supported, or the Add to Home Screen steps on iPhone and iPad.
 */
export const InstallButton = () => {
  const state = useInstallState();
  if (state !== "available" && state !== "ios") return null;

  const onClick = () => {
    if (state === "available") return void promptInstall();
    toast("Install Mandy", {
      duration: 10_000,
      icon: <Share className="size-4" aria-hidden />,
      description: "In Safari, tap Share, then choose Add to Home Screen.",
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Install Mandy"
      className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Download className="size-4" />
      <span className="max-sm:hidden">Install</span>
    </button>
  );
};
