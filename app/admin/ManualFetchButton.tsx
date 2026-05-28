"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ManualFetchButton({ secretToken }: { secretToken: string }) {
  const [isSyncing, setIsSyncing] = useState(false);
  const router = useRouter();

  const handleManualFetch = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ secret: secretToken }),
      });
      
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
}
