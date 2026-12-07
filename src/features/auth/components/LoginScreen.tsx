"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Loader2, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { OTP_LENGTH, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS, sendOtp, verifyOtp } from "../api";
import { formatSeconds, useCountdown } from "../use-countdown";
import { OtpInput } from "./OtpInput";

type Step = "request" | "verify";

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

/** Only same-site paths are allowed as a post-login destination. */
const safeNext = (next: string | null) => (next?.startsWith("/") && !next.startsWith("//") ? next : "/");

export function LoginScreen({ next }: { next: string | null }) {
  const [step, setStep] = useState<Step>("request");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);

  const expiresIn = useCountdown(expiresAt);
  const resendIn = useCountdown(resendAt);
  const expired = step === "verify" && expiresAt !== null && expiresIn === 0;

  const requestCode = async () => {
    setSending(true);
    setError(null);
    try {
      await sendOtp();
      const now = Date.now();
      setExpiresAt(now + OTP_TTL_SECONDS * 1000);
      setResendAt(now + RESEND_COOLDOWN_SECONDS * 1000);
      setCode("");
      if (step === "verify") toast.success("A new code is on its way");
      setStep("verify");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSending(false);
    }
  };

  const submit = async (otp: string) => {
    if (otp.length !== OTP_LENGTH || verifying || signedIn) return;
    setVerifying(true);
    setError(null);
    try {
      await verifyOtp(otp);
      setSignedIn(true);
      // Full page load so the proxy sees the new cookie on the very first request.
      window.location.replace(safeNext(next));
    } catch (e) {
      setError(errorText(e));
      setCode("");
      setVerifying(false);
    }
  };

  const back = () => {
    setStep("request");
    setError(null);
    setCode("");
  };

  return (
    <div className="w-full max-w-sm">
      <AnimatePresence mode="wait" initial={false}>
        {step === "request" ? (
          <motion.div
            key="request"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <IconBadge>
              <Mail />
            </IconBadge>
            <h1 className="mt-6 text-2xl font-semibold">Sign in to Mandy</h1>
            <p className="mt-2 text-muted-foreground">We&apos;ll email a 6-digit code to your inbox. No password needed.</p>

            <Button size="lg" className="mt-8 h-11 w-full text-[0.95rem]" onClick={requestCode} disabled={sending}>
              {sending ? <Loader2 className="animate-spin" /> : <Mail />}
              {sending ? "Sending code…" : "Email me a code"}
            </Button>

            <ErrorText message={error} />
          </motion.div>
        ) : (
          <motion.div
            key="verify"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <button
              type="button"
              onClick={back}
              className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[0.8rem] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Back
            </button>

            <IconBadge className="mt-5">
              <ShieldCheck />
            </IconBadge>
            <h1 className="mt-6 text-2xl font-semibold">Check your inbox</h1>
            <p className="mt-2 text-muted-foreground">
              {expired ? (
                <span className="text-destructive">This code has expired. Send a new one below.</span>
              ) : (
                <>
                  Enter the 6-digit code we just sent. It expires in{" "}
                  <span className="font-mono font-medium text-foreground tabular-nums">{formatSeconds(expiresIn)}</span>.
                </>
              )}
            </p>

            <form
              className="mt-8"
              onSubmit={(e) => {
                e.preventDefault();
                submit(code);
              }}
            >
              <motion.div
                key={error ?? "ok"}
                animate={error ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
                transition={{ duration: 0.35 }}
              >
                <OtpInput
                  value={code}
                  onChange={(v) => {
                    setCode(v);
                    if (error) setError(null);
                  }}
                  onComplete={submit}
                  length={OTP_LENGTH}
                  disabled={verifying || signedIn || expired}
                  invalid={!!error}
                  autoFocus
                />
              </motion.div>

              <ErrorText message={error} />

              <Button
                type="submit"
                size="lg"
                className="mt-6 h-11 w-full text-[0.95rem]"
                disabled={code.length !== OTP_LENGTH || verifying || signedIn || expired}
              >
                {(verifying || signedIn) && <Loader2 className="animate-spin" />}
                {signedIn ? "Opening Mandy…" : verifying ? "Verifying…" : "Verify and continue"}
              </Button>
            </form>

            <p className="mt-6 text-center text-[0.8rem] text-muted-foreground">
              Didn&apos;t get it?{" "}
              {resendIn > 0 && !expired ? (
                <span className="tabular-nums">Resend in {formatSeconds(resendIn)}</span>
              ) : (
                <button
                  type="button"
                  onClick={requestCode}
                  disabled={sending}
                  className="font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60"
                >
                  {sending ? "Sending…" : "Send a new code"}
                </button>
              )}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function IconBadge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`flex size-11 items-center justify-center rounded-xl bg-primary-soft text-accent-foreground [&_svg]:size-5 ${className}`}
    >
      {children}
    </div>
  );
}

function ErrorText({ message }: { message: string | null }) {
  return (
    <p role="alert" aria-live="polite" className="mt-3 min-h-5 text-[0.8rem] text-destructive">
      {message}
    </p>
  );
}
