import { prisma } from '@/lib/db';
import ManualFetchButton from "./ManualFetchButton";
import ExecutionHistory from "./ExecutionHistory"; // 🔄 Import the new interactive component

export const revalidate = 0;

export default async function AdminDashboard() {
  let dbStatus = "CONNECTED";
  let totalDevotionals = 0;
  try {
    totalDevotionals = await prisma.devotional.count();
  } catch (err) {
    dbStatus = "DISCONNECTED";
  }

 "use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// 🔄 Accept the secret token as a parameter prop
export default function ManualFetchButton({ secretToken }: { secretToken: string }) {
  const [isSyncing, setIsSyncing] = useState(false);
  const router = useRouter();

  const handleManualFetch = async () => {
    setIsSyncing(true);
    try {
      // 🚀 Inject the real token dynamically into the request query parameter
      const res = await fetch(`/api/scrape?secret=${secretToken}`);
      
      if (res.ok) {
        alert("Sync Completed Successfully!");
      } else {
        alert("Sync pipeline failed. Refreshing execution table logs...");
      }
    } catch (err) {
      alert("Network communication failure.");
    } finally {
      setIsSyncing(false);
      router.refresh(); 
    }
  };

  return (
    <button
      onClick={handleManualFetch}
      disabled={isSyncing}
      className={`px-4 py-2 text-xs uppercase tracking-widest font-sans border transition-all duration-300 ${
        isSyncing
          ? "bg-[#151310] text-[#4a4540] border-[#2a2520] cursor-not-allowed"
          : "bg-transparent hover:bg-[#c9a96e]/10 text-[#c9a96e] border-[#c9a96e]/30 active:scale-95"
      }`}
    >
      {isSyncing ? "Syncing Feed..." : "Manual Override"}
    </button>
  );
} const logs = await prisma.cronLog.findMany({
    orderBy: { triggeredAt: 'desc' },
    take: 10,
  });

  const lastLog = logs[0];
  const successCount = logs.filter(l => l.status === 'SUCCESS').length;
  const failCount = logs.filter(l => l.status !== 'SUCCESS').length;

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0]" style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
      
      {/* Subtle grain overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")", backgroundRepeat: 'repeat', backgroundSize: '128px' }} />

      {/* Top accent line */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e] to-transparent" />

      <div className="max-w-4xl mx-auto px-6 py-12 space-y-12">

        {/* Header */}
        <header className="space-y-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <p className="text-[10px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">
                System Administration
              </p>
              <h1 className="text-4xl font-normal text-[#f0e8d8] leading-snug tracking-tight"
                style={{ fontFamily: "'Georgia', serif" }}>
                Operations<br />
                <span className="text-[#c9a96e] italic">Dashboard</span>
              </h1>
              <p className="text-sm text-[#6b6560] font-sans font-light mt-2">
                Automation status, sync history &amp; system health.
              </p>
            </div>
            <div className="flex-shrink-0 mt-1">
              <ManualFetchButton secretToken={process.env.CRON_SECRET || ''}/>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-[#2a2520]" />
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="opacity-40">
              <path d="M6 0v12M0 6h12" stroke="#c9a96e" strokeWidth="1.2"/>
            </svg>
            <div className="flex-1 h-px bg-[#2a2520]" />
          </div>
        </header>

        {/* Status Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* DB Health */}
          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden group hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Database
            </p>
            <div className="flex items-center gap-2 mb-3">
              <span className={`text-xl font-normal tracking-wide ${dbStatus === 'CONNECTED' ? 'text-[#7dbf8e]' : 'text-[#c46b6b]'}`}
                style={{ fontFamily: "'Georgia', serif" }}>
                {dbStatus}
              </span>
              <span className={`w-2 h-2 rounded-full ${dbStatus === 'CONNECTED' ? 'bg-[#7dbf8e] shadow-[0_0_8px_#7dbf8e]' : 'bg-[#c46b6b]'}`} />
            </div>
            <p className="text-[11px] font-sans text-[#4a4540]">
              Neon PostgreSQL · {totalDevotionals.toLocaleString()} records
            </p>
          </div>

          {/* Automation Status */}
          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Last Automation
            </p>
            <div className="flex items-end gap-2 mb-3">
              <span className={`text-xl font-normal tracking-wide ${lastLog?.status === 'SUCCESS' ? 'text-[#7dbf8e]' : 'text-[#c46b6b]'}`}
                style={{ fontFamily: "'Georgia', serif" }}>
                {lastLog ? lastLog.status : 'NO RUNS'}
              </span>
            </div>
            <p className="text-[11px] font-sans text-[#4a4540]">
              {lastLog
                ? new Date(lastLog.triggeredAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
                : 'No automations logged yet'}
            </p>
          </div>

          {/* Run Summary */}
          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Run Summary (last 10)
            </p>
            <div className="flex items-end gap-4 mb-3">
              <div>
                <span className="text-xl font-normal text-[#7dbf8e]"
                  style={{ fontFamily: "'Georgia', serif" }}>{successCount}</span>
                <span className="text-[10px] font-sans text-[#4a4540] ml-1">passed</span>
              </div>
              <div>
                <span className="text-xl font-normal text-[#c46b6b]"
                  style={{ fontFamily: "'Georgia', serif" }}>{failCount}</span>
                <span className="text-[10px] font-sans text-[#4a4540] ml-1">failed</span>
              </div>
            </div>
            {logs.length > 0 && (
              <div className="flex gap-0.5 mt-1">
                {logs.slice().reverse().map((log) => (
                  <div key={log.id}
                    className={`flex-1 h-1 rounded-sm ${log.status === 'SUCCESS' ? 'bg-[#7dbf8e]/60' : 'bg-[#c46b6b]/60'}`} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Execution Log Table Section */}
        <section className="space-y-0">
          <div className="flex items-center gap-4 mb-0">
            <div>
              <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550]">
                Execution History
              </p>
            </div>
            <div className="flex-1 h-px bg-[#2a2520]" />
          </div>
          <ExecutionHistory logs={logs} />
        </section>

        {/* Footer */}
        <footer className="pt-4 border-t border-[#1e1c18] flex items-center justify-between">
          <p className="text-[10px] tracking-[0.2em] uppercase font-sans text-[#2a2520]">
            Daily Devotional · Admin
          </p>
          <p className="text-[10px] font-sans text-[#2a2520]">
            {new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </footer>

      </div>

      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
    </div>
  );
}
