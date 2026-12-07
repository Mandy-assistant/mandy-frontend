"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/utils/cn";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Called once all digits are filled in. */
  onComplete?: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
};

/** One box per digit. Typing moves forward, Backspace moves back, pasting a whole code fills every box. */
export function OtpInput({ value, onChange, onComplete, length = 6, disabled, invalid, autoFocus }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const commit = (next: string) => {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  };

  const setDigit = (i: number, raw: string) => {
    const typed = raw.replace(/\D/g, "");
    if (!typed) return;
    // Mobile keyboards can drop a whole code into one box: spread it from here.
    const next = (value.slice(0, i) + typed + value.slice(i + typed.length)).slice(0, length);
    const clean = commit(next);
    focus(Math.min(i + typed.length, clean.length));
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (digits[i]) {
        commit(value.slice(0, i) + value.slice(i + 1));
      } else if (i > 0) {
        commit(value.slice(0, i - 1) + value.slice(i));
        focus(i - 1);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const clean = commit(e.clipboardData.getData("text"));
    focus(clean.length);
  };

  return (
    <div role="group" aria-label="One-time code" className="flex justify-between gap-2 sm:gap-3">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          // Only the first box offers the code from SMS/email autofill.
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={length}
          disabled={disabled}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "size-12 min-w-0 flex-1 rounded-xl border bg-card text-center font-mono text-xl font-semibold text-foreground tabular-nums shadow-xs transition-[border-color,box-shadow] outline-none sm:size-14 sm:text-2xl",
            "focus:border-ring focus:ring-4 focus:ring-ring/25",
            digit && "border-foreground/25",
            invalid && "border-destructive focus:border-destructive focus:ring-destructive/20",
            "disabled:opacity-60",
          )}
        />
      ))}
    </div>
  );
}
