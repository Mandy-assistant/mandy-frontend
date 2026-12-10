import { api, toQuery } from "@/lib/api";

/** Mirrors mandy-backend app/features/mail/schemas.py and app/features/push/schemas.py. */
export type MailCategory =
  | "interview"
  | "assessment"
  | "offer"
  | "application_update"
  | "application_received"
  | "rejection"
  | "recruiter_outreach"
  | "job_alert";

export type JobEmail = {
  id: number;
  gmail_message_id: string;
  thread_id: string;
  from_name: string | null;
  from_email: string;
  subject: string;
  snippet: string;
  received_at: string;
  category: MailCategory;
  category_source: "ai" | "rules";
  company: string | null;
  role: string | null;
  summary: string | null;
  action_needed: boolean;
  is_read: boolean;
  gmail_url: string;
};

export type MailPage = {
  items: JobEmail[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  unread_count: number;
};

export type MailSummary = { unread_count: number; by_category: Partial<Record<MailCategory, number>> };

export type MailStatus = {
  connected: boolean;
  email: string | null;
  status: "active" | "reauth_required" | null;
  last_synced_at: string | null;
  last_error: string | null;
  syncing: boolean;
};

export type CategoryInfo = { id: MailCategory; label: string };

export type NotificationPreferences = { enabled: boolean; categories: MailCategory[] };

type ListParams = { page: number; limit: number; category?: MailCategory[]; unread?: boolean };

export const getMailStatus = (signal?: AbortSignal) => api<MailStatus>("/mail/status", { signal });
export const startMailSync = () => api<{ started: boolean }>("/mail/sync", { method: "POST" });
export const getMailSummary = (signal?: AbortSignal) => api<MailSummary>("/mail/summary", { signal });
export const getCategories = (signal?: AbortSignal) => api<CategoryInfo[]>("/mail/categories", { signal });

export const listMail = ({ unread, ...params }: ListParams, signal?: AbortSignal) =>
  api<MailPage>(`/mail${toQuery({ ...params, unread: unread ? "true" : null })}`, { signal });

export const getMail = (id: number, signal?: AbortSignal) => api<JobEmail>(`/mail/${id}`, { signal });
export const setMailRead = (id: number, is_read: boolean) =>
  api<JobEmail>(`/mail/${id}`, { method: "PATCH", body: { is_read } });
export const markAllMailRead = () => api<void>("/mail/read-all", { method: "POST" });

/** Gmail OAuth is a full-page redirect chain (Google, then back to /mail), never a fetch. */
export const GMAIL_CONNECT_URL = "/api/v1/connect";

export const getPushPublicKey = () => api<{ public_key: string }>("/push/public-key");
export const savePushSubscription = (subscription: PushSubscriptionJSON) =>
  api("/push/subscriptions", { method: "POST", body: subscription });
export const deletePushSubscription = (endpoint: string) =>
  api<void>("/push/subscriptions", { method: "DELETE", body: { endpoint } });
export const sendTestPush = () => api<{ sent: number; failed: number }>("/push/test", { method: "POST" });

export const getPreferences = (signal?: AbortSignal) =>
  api<NotificationPreferences>("/notifications/preferences", { signal });
export const savePreferences = (prefs: NotificationPreferences) =>
  api<NotificationPreferences>("/notifications/preferences", { method: "PUT", body: prefs });
