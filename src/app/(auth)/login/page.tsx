import type { Metadata } from "next";
import { LoginScreen } from "@/features/auth/components/LoginScreen";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return <LoginScreen next={typeof next === "string" ? next : null} />;
}
