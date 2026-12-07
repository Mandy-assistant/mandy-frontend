import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-brand-foreground lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" />
        <div className="pointer-events-none absolute -right-32 -bottom-32 size-[28rem] rounded-full bg-white/10 blur-3xl" />

        <Logo className="relative" inverted />

        <div className="relative mt-auto max-w-md">
          <p className="text-4xl leading-[1.15] font-semibold tracking-tight">
            Your day, your goals,
            <br />
            one calm place.
          </p>
          <p className="mt-4 text-base text-brand-foreground/75">
            Mandy keeps your study plan, job search and career growth together, so you can focus on what&apos;s next.
          </p>
        </div>

        <p className="relative mt-12 text-xs text-brand-foreground/60">Private by design · Only you can sign in</p>
      </aside>

      {/* Form side */}
      <main className="flex min-w-0 flex-col p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-12">{children}</div>
        <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Mandy</p>
      </main>
    </div>
  );
}
