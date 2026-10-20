"use client";

import { useEffect, useState } from 'react';

// Live service checks (R2, ElevenLabs, the audio Worker). They call outside
// APIs, so they load after the page instead of holding it up.

export interface ServiceStatus {
  r2: { connected: boolean; error: string; totalSizeBytes: number; fileCount: number; usagePct: number };
  elevenlabs: { connected: boolean; error: string; characterCount: number; characterLimit: number; usagePct: number; tier: string };
}

export interface WorkerUsage {
  configured: boolean;
  requestsToday: number;
  errorsToday: number;
  dailyLimit: number;
  usagePct: number;
  message?: string;
}

export function useServiceStatus() {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/audio/connection-status')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => !cancelled && setStatus(d))
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, []);

  return { status, failed, loading: !status && !failed };
}

export function useWorkerUsage() {
  const [usage, setUsage] = useState<WorkerUsage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/cloudflare/worker-usage')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => !cancelled && setUsage(d))
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, []);

  return { usage, failed, loading: !usage && !failed };
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(0.1, bytes / 1024 ** 2).toFixed(1)} MB`;
}
