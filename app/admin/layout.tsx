import { Geist_Mono } from "next/font/google";

// Geist Mono is only used in the admin dashboard (execution logs, raw-text
// editor). Loading it here keeps it off the public devotional pages' critical
// path. It exposes --font-geist-mono, which globals.css maps to --font-mono.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={geistMono.variable}>{children}</div>;
}
