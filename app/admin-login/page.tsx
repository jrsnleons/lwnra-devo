"use client";

import { useState } from "react";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return; // Prevent double-submission loops
    
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (data.success) {
        // 🚀 THE LAG FIX: Hard navigation breaks through the Next.js cache boundary 
        // instantly, completely bypassing the double-click/hang issue!
        window.location.href = "/admin";
      } else {
        setError(data.error || "Access Denied.");
      }
    } catch (err) {
      setError("Failed to establish secure gateway handshake.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] flex items-center justify-center p-6 relative"
      style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
      
      {/* Subtle grain overlay to match the main panel */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")", backgroundRepeat: 'repeat', backgroundSize: '128px' }} />

      <div className="w-full max-w-sm bg-[#151310] border border-[#2a2520] rounded-sm p-8 shadow-2xl relative space-y-8">
        {/* Top accent line */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/40 to-transparent" />

        {/* Branding Header */}
        <div className="space-y-3 text-center">
          <p className="text-[9px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">
            System Security Gate
          </p>
          <h1 className="text-3xl font-normal text-[#f0e8d8] tracking-tight">
            Operations <span className="text-[#c9a96e] italic">Login</span>
          </h1>
          
          {/* Decorative rule with cross ornament */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex-1 h-px bg-[#2a2520]" />
            <svg width="8" height="8" viewBox="0 0 12 12" fill="none" className="opacity-30">
              <path d="M6 0v12M0 6h12" stroke="#c9a96e" strokeWidth="1.2"/>
            </svg>
            <div className="flex-1 h-px bg-[#2a2520]" />
          </div>
        </div>

        {/* Input Interface Form */}
        <form onSubmit={handleLoginSubmit} className="space-y-5">
          <div className="space-y-1">
            <input
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-4 py-3 text-center text-[#f0e8d8] placeholder-[#4a4540] focus:outline-none focus:border-[#c9a96e]/60 transition-all duration-300 font-sans tracking-widest text-sm"
              disabled={isLoading}
              required
            />
          </div>

          {error && (
            <p className="text-[#c46b6b] text-[11px] italic font-sans text-center bg-[#c46b6b]/5 py-2 border border-[#c46b6b]/10 rounded-sm">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-2.5 text-xs uppercase tracking-widest font-sans border transition-all duration-300 ${
              isLoading
                ? "bg-[#151310] text-[#4a4540] border-[#2a2520] cursor-not-allowed"
                : "bg-transparent hover:bg-[#c9a96e]/10 text-[#c9a96e] border-[#c9a96e]/30 active:scale-98"
            }`}
          >
            {isLoading ? "Authorizing Security Key..." : "Unlock Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
