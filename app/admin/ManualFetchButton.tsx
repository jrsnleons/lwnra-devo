"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ManualFetchButton() {
  const [isSyncing, setIsSyncing] = useState(false);
  const router = useRouter();

  const handleManualFetch = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/scrape?secret=YOUR_CRON_SECRET_VALUE");
      if (res.ok) {
        alert("Sync Completed Successfully!");
        router.refresh(); // Forces Next.js to reload server values on the dashboard layout
      } else {
        alert("Sync failed. Check system logs below.");
      }
    } catch (err) {
      alert("Network communication failure.");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <button
      onClick={handleManualFetch}
      disabled={isSyncing}
      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-md ${
        isSyncing 
          ? "bg-slate-800 text-slate-500 cursor-not-allowed" 
          : "bg-cyan-500 hover:bg-cyan-400 text-slate-950 active:scale-95"
      }`}
    >
      {isSyncing ? "Executing Extraction..." : "Force Manual Sync"}
    </button>
  );
}
