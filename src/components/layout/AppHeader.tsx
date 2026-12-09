"use client";

import { Home, LogOut, Newspaper } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { InstallButton } from "@/components/pwa/pwa";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/utils/cn";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/news", label: "News", icon: Newspaper },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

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
              <Icon className="size-4" />
              <span className="max-sm:hidden">{label}</span>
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
