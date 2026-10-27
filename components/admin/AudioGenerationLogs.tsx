"use client";

import React, { useState, useEffect } from 'react';
import { History, Activity, AlertCircle, Loader2, Gauge, ChevronDown } from 'lucide-react';
import { formatScheduleStamp } from '@/lib/format/date';
import { modelName } from '@/lib/services/ttsModels';

interface LogEntry {
  id: string;
  devotionalId: string;
  voiceName: string;
  status: 'SUCCESS' | 'FAILED';
  charactersUsed: number;
  credits: number;
  modelId: string | null;
  apiKeyLabel: string | null;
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
        <div className="bg-surface border border-rule rounded p-5 max-w-md relative overflow-hidden">
          <div className="flex items-center gap-2 mb-3 text-gold-ink">
            <Gauge size={14} />
            <span className="text-[13px] font-semibold">
              ElevenLabs Credits (This Month)
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="tnum text-[22px] font-medium text-ink">
              {stats.currentMonthChars.toLocaleString()}
            </span>
            <span className="text-[13px] text-ink-2">
              / {stats.monthlyLimit.toLocaleString()} characters used
            </span>
          </div>

          <div className="mt-3 space-y-1">
            <div className="w-full bg-[#ebe4d8] rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  stats.usagePct > 85
                    ? 'bg-bad'
                    : stats.usagePct > 60
                    ? 'bg-attn-mark'
                    : 'bg-ink'
                }`}
                style={{ width: `${stats.usagePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[13px] text-ink-2">
              <span>{stats.usagePct.toFixed(1)}% quota used</span>
              <span>Resets first of next month</span>
            </div>
          </div>
        </div>
      )}

      {/* Logs Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <History size={14} className="text-gold-ink" />
          <h2 className="text-[16px] font-semibold text-ink">
            Recent generations
          </h2>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 text-ink-2">
            <Loader2 className="animate-spin text-gold-ink mb-3" size={24} />
            <span className="text-[13px]">Loading activity log...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-rule rounded bg-surface text-ink-2 text-center">
            <Activity size={24} className="mb-2 opacity-40 text-gold-ink" />
            <p className="text-[15px] font-medium text-ink">Nothing generated yet</p>
            <p className="text-[13px] mt-1">
              Generation logs will show up here after running TTS tasks.
            </p>
          </div>
        ) : (
          <div className="border border-rule rounded overflow-hidden">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface border-b border-rule text-ink-2 text-[13px]">
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Devotional ID</th>
                  <th className="py-3 px-4 font-semibold">Voice</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold">Model · key</th>
                  <th className="py-3 px-4 font-semibold text-right">Characters</th>
                  <th className="py-3 px-4 font-semibold text-right">Credits</th>
                  <th className="py-3 px-4 font-semibold text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-ink">
                {logs.map((log) => {
                  const isExpanded = !!expandedLogIds[log.id];
                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-surface transition-colors">
                        <td className="py-3 px-4 text-ink">
                          {formatScheduleStamp(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[13px] opacity-60">
                          {log.devotionalId}
                        </td>
                        <td className="py-3 px-4 font-reading text-ink">
                          {log.voiceName}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {log.status === 'SUCCESS' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[13px] bg-ok-wash text-ok border border-[#bcd9c6]">
                              Success
                            </span>
                          ) : (
                            <button
                              onClick={() => toggleExpandLog(log.id)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[13px] bg-bad-wash text-bad border border-[#ecc2bd] hover:bg-bad-wash transition-colors cursor-pointer select-none"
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
                        <td className="py-3 px-4 text-ink-2">
                          {log.modelId ? modelName(log.modelId) : 'Unknown model'}
                          <span className="font-mono"> · {log.apiKeyLabel ?? '—'}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {log.charactersUsed.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {Math.round(log.credits).toLocaleString()}
                          {!log.modelId && <span className="text-ink-2" title="Model wasn't recorded, so this assumes one credit per character"> *</span>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-ink">
                          {formatDuration(log.durationSeconds)}
                        </td>
                      </tr>

                      {/* Collapsible Error Message Row */}
                      {log.status === 'FAILED' && isExpanded && (
                        <tr className="bg-bad-wash">
                          <td colSpan={8} className="px-4 py-2.5 border-b border-rule">
                            <div className="flex items-start gap-2 bg-bad-wash border border-[#ecc2bd] rounded p-3 text-[13px] font-mono text-bad leading-relaxed whitespace-pre-wrap break-all text-left">
                              <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold text-[13px] text-bad block mb-1">
                                  What went wrong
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
