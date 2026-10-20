import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { getSystemNeedsAttention } from "@/lib/admin/data";
import { adminFontVars } from "@/lib/admin/fonts";
import { getMaintenance } from "@/lib/services/siteStatus";

export const metadata: Metadata = {
  title: { default: "Admin · LWNRA Devotionals", template: "%s · LWNRA admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [systemNeedsAttention, pause] = await Promise.all([getSystemNeedsAttention(), getMaintenance(true)]);
  return (
    <div className={adminFontVars}>
      <AdminShell systemNeedsAttention={systemNeedsAttention} paused={pause.on}>{children}</AdminShell>
    </div>
  );
}
