import type { Metadata } from "next";
import { MailScreen } from "@/features/mail/components/MailScreen";
import { isCategory } from "@/features/mail/utils";

export const metadata: Metadata = { title: "Job mail" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function MailPage({ searchParams }: PageProps<"/mail">) {
  const sp = await searchParams;
  const category = first(sp.category);
  const id = Number(first(sp.id));
  const gmail = first(sp.gmail);
  return (
    <MailScreen
      initial={{
        category: isCategory(category) ? category : null,
        unread: first(sp.unread) === "1",
        openId: Number.isInteger(id) && id > 0 ? id : null,
        gmail: gmail === "connected" || gmail === "error" ? gmail : null,
        reason: first(sp.reason) ?? null,
      }}
    />
  );
}
