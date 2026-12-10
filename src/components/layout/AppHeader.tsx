"use client";

import { Home, LogOut, Mail, Newspaper } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { InstallButton } from "@/components/pwa/pwa";
import { useMailSummary } from "@/features/mail/use-mail-summary";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/utils/cn";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/news", label: "News", icon: Newspaper },
  { href: "/mail", label: "Job mail", icon: Mail },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const unread = useMailSummary()?.unread_count ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Mandy home">
          <Logo />
        </Link>

        <nav aria-label="Main" className="ml-2 flex items-center gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
                isActive(href) ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span className="relative">
                <Icon className="size-4" />
                {href === "/mail" && unread > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-4 rounded-full bg-primary px-1 text-center text-[0.6rem] leading-4 font-semibold text-primary-foreground tabular-nums sm:hidden">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </span>
              <span className="max-sm:hidden">{label}</span>
              {href === "/mail" && unread > 0 && (
                <span
                  className="rounded-full bg-primary px-1.5 text-[0.7rem] leading-5 font-semibold text-primary-foreground tabular-nums max-sm:hidden"
                  aria-label={`${unread} unread`}
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <InstallButton />
          <ThemeToggle />
          <form action="/auth/logout" method="post">
            <button
              type="submit"
              aria-label="Sign out"
              className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" />
              <span className="max-sm:hidden">Sign out</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
