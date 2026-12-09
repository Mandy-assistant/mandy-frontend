import { ArrowRight, Newspaper } from "lucide-react";
import Link from "next/link";

/** Placeholder home: the real dashboard comes later. */
export default function HomePage() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
        <p className="text-xs font-semibold tracking-widest text-primary uppercase">Signed in</p>
        <h1 className="mt-3 text-2xl font-semibold">Welcome to Mandy</h1>
        <p className="mt-2 text-muted-foreground">Your home screen is on its way. Meanwhile, catch up on tech news.</p>
        <Link
          href="/news"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
        >
          <Newspaper className="size-4" /> Open news <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
