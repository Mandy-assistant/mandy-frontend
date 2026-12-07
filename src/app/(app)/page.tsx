import { LogOut } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

/** Placeholder home: the real dashboard comes later. */
export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between border-b px-6 py-4">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <form action="/auth/logout" method="post">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">Signed in</p>
          <h1 className="mt-3 text-2xl font-semibold">Welcome to Mandy</h1>
          <p className="mt-2 text-muted-foreground">Your home screen is on its way. Check back soon.</p>
        </div>
      </main>
    </div>
  );
}
