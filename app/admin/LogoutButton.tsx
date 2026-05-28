"use client";

import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/admin/logout", {
        method: "POST",
      });
      
      if (res.ok) {
        window.location.href = "/admin-login";
      } else {
        alert("Logout failed.");
      }
    } catch (err) {
      alert("Network failure.");
    }
  };

  return (
    <button
      onClick={handleLogout}
      className="px-3 py-1.5 text-[9px] uppercase tracking-[0.2em] font-sans border border-[#c46b6b]/30 text-[#c46b6b] hover:bg-[#c46b6b]/10 transition-colors rounded-sm"
    >
      Sign Out
    </button>
  );
}
