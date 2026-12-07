import { api } from "@/lib/api";

type MessageResponse = { message: string };

/** Emails a fresh 6-digit code to the admin inbox. Valid for 5 minutes. */
export const sendOtp = () => api<MessageResponse>("/auth/send-otp", { method: "POST" });

/** Checks the code; on success the API sets the httpOnly `access_token` cookie. */
export const verifyOtp = (otp: string) => api<MessageResponse>("/auth/verify-otp", { method: "POST", body: { otp } });

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60;
export const RESEND_COOLDOWN_SECONDS = 30;
