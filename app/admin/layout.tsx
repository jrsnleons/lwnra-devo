import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { getSystemNeedsAttention } from "@/lib/admin/data";
import { adminFontVars } from "@/lib/admin/fonts";
import { getMaintenance } from "@/lib/services/siteStatus";
import { neonUsageNeedsAttention } from "@/lib/services/neonUsage";

export const metadata: Metadata = {
  title: { default: "Admin · LWNRA Devotionals", template: "%s · LWNRA admin" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [syncNeedsAttention, usageNeedsAttention, pause] = await Promise.all([
    getSystemNeedsAttention(),
    neonUsageNeedsAttention(),
    getMaintenance(true),
  ]);
  const systemNeedsAttention = syncNeedsAttention || usageNeedsAttention;
  return (
    <div className={adminFontVars}>
      <AdminShell systemNeedsAttention={systemNeedsAttention} paused={pause.on}>{children}</AdminShell>
    </div>
  );
}
