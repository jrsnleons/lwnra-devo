"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { btn, field } from "@/components/admin/ui";

// Only follow ?next= back into the admin or the preview, never to another site.
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next") || "";
  return /^\/(admin|preview)(\/|\?|$)/.test(next) ? next : "/admin";
}

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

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
        window.location.href = nextPath();
      } else {
        setError(
          response.status === 401
            ? "That password is not right."
            : response.status === 429
              ? "Too many attempts. Wait a minute and try again."
              : data.error || "Signing in failed. Try again."
        );
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-10 text-ink">
      <div className="flex w-full max-w-[360px] flex-col gap-7">
        <div className="flex flex-col items-center gap-3 text-center">
          <svg width="26" height="26" viewBox="0 0 22 22" aria-hidden="true">
            <path d="M11 2v18M5 8h12" stroke="var(--color-gold)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
          <div className="flex flex-col gap-1">
            <h1 className="font-reading text-[26px] font-medium leading-tight">Devotionals admin</h1>
            <p className="text-[14px] text-ink-2">Living Word NRA</p>
          </div>
        </div>

        <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4 rounded-lg border border-rule bg-surface p-6" noValidate>
          <div className="flex flex-col gap-2">
            <label htmlFor="admin-password" className="text-[14px] font-semibold">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "login-error" : undefined}
              className={field}
              disabled={isLoading}
              required
            />
            {error && (
              <p id="login-error" role="alert" className="text-[13px] font-medium text-bad">
                {error}
              </p>
            )}
          </div>

          <button type="submit" disabled={isLoading || !password} className={btn("primary", "md", "w-full")}>
            {isLoading && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {isLoading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
