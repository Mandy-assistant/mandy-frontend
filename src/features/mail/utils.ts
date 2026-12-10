import {
  Bell,
  CalendarClock,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  type LucideIcon,
  MailCheck,
  PartyPopper,
  UserRoundSearch,
} from "lucide-react";
import type { JobEmail, MailCategory } from "./api";

export { timeAgo } from "@/features/news/utils";

type CategoryMeta = { label: string; icon: LucideIcon; dot: string; badge: string; empty: string };

/** Display order, labels, icons and token-backed colours. Labels match GET /mail/categories. */
export const CATEGORY_META: Record<MailCategory, CategoryMeta> = {
  interview: {
    label: "Interview",
    icon: CalendarClock,
    dot: "bg-mail-interview",
    badge: "bg-mail-interview/12 text-mail-interview",
    empty: "No interview invites yet. They'll show up here the moment they land.",
  },
  assessment: {
    label: "Assessment",
    icon: ClipboardCheck,
    dot: "bg-mail-assessment",
    badge: "bg-mail-assessment/15 text-mail-assessment",
    empty: "No coding tests or assessments right now.",
  },
  offer: {
    label: "Offer",
    icon: PartyPopper,
    dot: "bg-mail-offer",
    badge: "bg-mail-offer/12 text-mail-offer",
    empty: "No offers yet. Keep going.",
  },
  application_update: {
    label: "Application update",
    icon: CircleCheck,
    dot: "bg-mail-update",
    badge: "bg-mail-update/12 text-mail-update",
    empty: "No progress updates on your applications yet.",
  },
  application_received: {
    label: "Application received",
    icon: MailCheck,
    dot: "bg-mail-received",
    badge: "bg-mail-received/12 text-mail-received",
    empty: "Confirmations for jobs you apply to will collect here.",
  },
  rejection: {
    label: "Rejection",
    icon: CircleX,
    dot: "bg-mail-rejection",
    badge: "bg-mail-rejection/12 text-mail-rejection",
    empty: "No rejections. Nice.",
  },
  recruiter_outreach: {
    label: "Recruiter outreach",
    icon: UserRoundSearch,
    dot: "bg-mail-outreach",
    badge: "bg-mail-outreach/12 text-mail-outreach",
    empty: "No recruiters have reached out about a specific role yet.",
  },
  job_alert: {
    label: "Job alert",
    icon: Bell,
    dot: "bg-mail-alert",
    badge: "bg-mail-alert/15 text-mail-alert",
    empty: "No job alerts from LinkedIn, Naukri or other boards yet.",
  },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as MailCategory[];

export const isCategory = (value: string | undefined): value is MailCategory =>
  !!value && (CATEGORIES as string[]).includes(value);

/** "Acme · Frontend Developer", falling back to the sender. */
export function headline(e: JobEmail) {
  const who = e.company ?? e.from_name ?? e.from_email;
  return e.role ? `${who} · ${e.role}` : who;
}

/** First letter for the avatar. */
export const initial = (e: JobEmail) => (e.company ?? e.from_name ?? e.from_email).trim().charAt(0).toUpperCase() || "?";

/** Best one-line description: the AI summary, else Gmail's snippet. */
export const blurb = (e: JobEmail) => e.summary?.trim() || e.snippet.trim();

/** Fired whenever read state changes or new mail arrives, so badges elsewhere refresh. */
export const MAIL_CHANGED_EVENT = "mandy:mail-changed";
export const announceMailChanged = () => window.dispatchEvent(new Event(MAIL_CHANGED_EVENT));
