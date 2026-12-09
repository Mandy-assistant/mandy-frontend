import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { ReloadButton } from "@/components/pwa/ReloadButton";

export const metadata: Metadata = { title: "Offline" };

/** Shown by the service worker when a page isn't cached and there's no connection. */
export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <Logo />
        <h1 className="text-2xl font-semibold tracking-tight">You&apos;re offline</h1>
        <p className="text-muted-foreground">
          Mandy needs a connection for fresh news and your data. Pages you opened recently still work.
        </p>
        <ReloadButton />
      </div>
    </main>
  );
}
