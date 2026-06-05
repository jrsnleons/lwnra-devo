"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BackfillButton() {
  const [isBackfilling, setIsBackfilling] = useState(false);
  const router = useRouter();

  const handleBackfill = async () => {
    if (!confirm("Are you sure you want to backfill missing scripture translations (ESV, NIV, NLT, KJV) for all devotionals? This may take several seconds.")) {
      return;
    }

    setIsBackfilling(true);
    try {
      const res = await fetch("/api/admin/backfill-scriptures", {
        method: "POST",
      });
      
      if (res.ok) {
        const data = await res.json();
        alert(data.message || "Backfill completed successfully!");
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(`Backfill failed: ${errorData.error || "Please check server logs."}`);
      }
    } catch (err) {
      alert("Network communication failure.");
    } finally {
      setIsBackfilling(false);
      router.refresh(); 
    }
  };

  return (
    <button
      onClick={handleBackfill}
      disabled={isBackfilling}
      className={`px-4 py-2 text-xs uppercase tracking-widest font-sans border transition-all duration-300 ${
        isBackfilling
          ? "bg-[#151310] text-[#4a4540] border-[#2a2520] cursor-not-allowed"
          : "bg-transparent hover:bg-[#c9a96e]/10 text-[#c9a96e] border-[#c9a96e]/30 active:scale-95"
      }`}
    >
      {isBackfilling ? "Backfilling..." : "Backfill Scriptures"}
    </button>
  );
}
