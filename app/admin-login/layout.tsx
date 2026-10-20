import type { Metadata } from "next";
import { adminFontVars } from "@/lib/admin/fonts";

export const metadata: Metadata = {
  title: "Sign in · LWNRA admin",
  robots: { index: false, follow: false },
};

export default function AdminLoginLayout({ children }: { children: React.ReactNode }) {
  return <div className={`admin ${adminFontVars}`}>{children}</div>;
}
