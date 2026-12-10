import { ArrowRight, Mail, Newspaper } from "lucide-react";
import Link from "next/link";

const LINKS = [
  { href: "/mail", icon: Mail, title: "Job mail", body: "Applications, interviews and offers from your Gmail." },
  { href: "/news", icon: Newspaper, title: "Tech news", body: "Fresh stories, summarised and sorted." },
] as const;

/** Placeholder home: the real dashboard comes later. */
export default function HomePage() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
        <p className="text-xs font-semibold tracking-widest text-primary uppercase">Signed in</p>
        <h1 className="mt-3 text-2xl font-semibold">Welcome to Mandy</h1>
        <p className="mt-2 text-muted-foreground">Your home screen is on its way. Meanwhile, jump in here.</p>
        <div className="mt-6 space-y-2 text-left">
          {LINKS.map(({ href, icon: Icon, title, body }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-3 rounded-xl border p-3 transition-colors hover:border-primary/30 hover:bg-muted/50"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-foreground">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-[0.85rem] text-muted-foreground">{body}</span>
              </span>
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
