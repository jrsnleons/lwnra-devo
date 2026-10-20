import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { getSystemNeedsAttention } from "@/lib/admin/data";
import { adminFontVars } from "@/lib/admin/fonts";

export const metadata: Metadata = {
  title: { default: "Admin · LWNRA Devotionals", template: "%s · LWNRA admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const systemNeedsAttention = await getSystemNeedsAttention();
  return (
    <div className={adminFontVars}>
      <AdminShell systemNeedsAttention={systemNeedsAttention}>{children}</AdminShell>
    </div>
  );
}
