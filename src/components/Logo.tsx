import { cn } from "@/utils/cn";

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-lg",
          inverted ? "bg-brand-foreground text-brand" : "bg-primary text-primary-foreground",
        )}
      >
        <svg viewBox="0 0 64 64" className="size-5" aria-hidden>
          <path
            d="M16 46V20l16 15 16-15v26"
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-tight">Mandy</span>
    </div>
  );
}
