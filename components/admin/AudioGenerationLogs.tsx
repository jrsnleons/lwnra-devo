"use client";

import React, { useState, useEffect } from 'react';
import { History, Activity, AlertCircle, Loader2, Gauge, ChevronDown } from 'lucide-react';
import { formatScheduleStamp } from '@/lib/format/date';

interface LogEntry {
  id: string;
  devotionalId: string;
  voiceName: string;
  status: 'SUCCESS' | 'FAILED';
  charactersUsed: number;
  durationSeconds: number | null;
  errorMessage: string | null;
  createdAt: string;
}

interface MonthlyStats {
  currentMonthChars: number;
  monthlyLimit: number;
  usagePct: number;
}

export default function AudioGenerationLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<MonthlyStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/audio/logs');
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs || []);
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to load generation logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const toggleExpandLog = (id: string) => {
    setExpandedLogIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const formatDuration = (sec: number | null) => {
    if (sec === null) return '—';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-6">
      {/* ElevenLabs Credit Tracker Card */}
      {stats && (
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5 max-w-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="flex items-center gap-2 mb-3 text-[#c9a96e]">
            <Gauge size={14} />
            <span className="text-[10px] tracking-wider uppercase font-sans font-semibold">
              ElevenLabs Credits (This Month)
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-serif text-[#f0e8d8]">
              {stats.currentMonthChars.toLocaleString()}
            </span>
            <span className="text-xs text-[#5a5550] font-sans">
              / {stats.monthlyLimit.toLocaleString()} characters used
            </span>
          </div>

          <div className="mt-3 space-y-1">
            <div className="w-full bg-[#1c1a14] rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  stats.usagePct > 85
                    ? 'bg-red-500'
                    : stats.usagePct > 60
                    ? 'bg-amber-500'
                    : 'bg-[#c9a96e]'
                }`}
                style={{ width: `${stats.usagePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] font-sans text-[#4a4540]">
              <span>{stats.usagePct.toFixed(1)}% quota used</span>
              <span>Resets first of next month</span>
            </div>
          </div>
        </div>
      )}

      {/* Logs Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <History size={14} className="text-[#c9a96e]" />
          <h3 className="text-xs font-sans font-semibold tracking-wider uppercase text-[#c9a96e]">
            Recent Audio Generation History
          </h3>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#5a5550]">
            <Loader2 className="animate-spin text-[#c9a96e] mb-3" size={24} />
            <span className="text-xs font-sans">Loading activity log...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-[#1e1c18] rounded bg-[#111009]/20 text-[#5a5550] text-center">
            <Activity size={24} className="mb-2 opacity-40 text-[#c9a96e]" />
            <p className="text-sm font-serif text-[#9a8f82]">No Activity Logged</p>
            <p className="text-xs font-sans mt-1">
              Generation logs will show up here after running TTS tasks.
            </p>
          </div>
        ) : (
          <div className="border border-[#1e1c18] rounded overflow-hidden">
            <table className="w-full text-left border-collapse font-sans text-xs">
              <thead>
                <tr className="bg-[#111009] border-b border-[#1e1c18] text-[#5a5550] uppercase tracking-wider text-[9px]">
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Devotional ID</th>
                  <th className="py-3 px-4 font-semibold">Voice Used</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold text-center">Characters</th>
                  <th className="py-3 px-4 font-semibold text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1c18] text-[#9a8f82]">
                {logs.map((log) => {
                  const isExpanded = !!expandedLogIds[log.id];
                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-[#111009]/20 transition-colors">
                        <td className="py-3 px-4 text-[#8a7f72]">
                          {formatScheduleStamp(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[10px] opacity-60">
                          {log.devotionalId}
                        </td>
                        <td className="py-3 px-4 font-serif text-[#f0e8d8]">
                          {log.voiceName}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {log.status === 'SUCCESS' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-emerald-950/40 text-emerald-400 border border-emerald-900/30">
                              Success
                            </span>
                          ) : (
                            <button
                              onClick={() => toggleExpandLog(log.id)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-red-950/40 text-red-400 border border-red-900/30 hover:bg-red-900/25 transition-colors cursor-pointer select-none"
                            >
                              Failed
                              <ChevronDown
                                size={10}
                                className={`transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {log.charactersUsed.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#f0e8d8]">
                          {formatDuration(log.durationSeconds)}
                        </td>
                      </tr>

                      {/* Collapsible Error Message Row */}
                      {log.status === 'FAILED' && isExpanded && (
                        <tr className="bg-red-950/5">
                          <td colSpan={6} className="px-4 py-2.5 border-b border-[#1e1c18]">
                            <div className="flex items-start gap-2 bg-red-950/10 border border-red-900/20 rounded p-3 text-[11px] font-mono text-red-400/90 leading-relaxed whitespace-pre-wrap break-all text-left">
                              <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold uppercase tracking-wider text-[8px] text-red-500 font-sans block mb-1">
                                  Generation Error Message
                                </span>
                                {log.errorMessage || 'Unknown error occurred during TTS synthesis.'}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
