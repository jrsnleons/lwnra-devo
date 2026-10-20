"use client";

import React, { useState, useEffect } from 'react';
import { Database, Trash2, Calendar, Loader2, CheckSquare, Square, HardDrive, Activity, AlertTriangle } from 'lucide-react';
import { formatShortDate } from '@/lib/format/date';

interface DevotionalGroup {
  devotionalId: string;
  title: string;
  date: string;
  files: {
    key: string;
    sizeBytes: number;
    lastModified: string;
  }[];
  totalSize: number;
}

interface StorageStats {
  totalSizeBytes: number;
  fileCount: number;
  usagePct: number;
}

interface WorkerUsage {
  configured: boolean;
  scriptName: string;
  requestsToday: number;
  errorsToday: number;
  dailyLimit: number;
  usagePct: number;
  dayStart: string;
  message?: string;
}

interface AudioStorageManagerProps {
  onToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export default function AudioStorageManager({ onToast }: AudioStorageManagerProps) {
  const [devotionals, setDevotionals] = useState<DevotionalGroup[]>([]);
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [workerUsage, setWorkerUsage] = useState<WorkerUsage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteBeforeDate, setDeleteBeforeDate] = useState('');
  
  // Connection check states
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'failed'>('idle');
  const [connectionError, setConnectionError] = useState('');

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus('idle');
    setConnectionError('');
    try {
      const res = await fetch('/api/admin/audio/test-connection', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setConnectionStatus('success');
        onToast(data.message || 'R2 connection test successful.', 'success');
      } else {
        setConnectionStatus('failed');
        setConnectionError(data.error || 'Connection failed.');
        onToast(data.error || 'R2 connection test failed.', 'error');
      }
    } catch {
      setConnectionStatus('failed');
      setConnectionError('Network error during connection check.');
      onToast('Network error testing R2 connection.', 'error');
    } finally {
      setIsTestingConnection(false);
    }
  };

  const fetchStorageData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/audio/files');
      const data = await res.json();
      if (res.ok) {
        setStats(data.stats);
        const groups: DevotionalGroup[] = [];
        const devKeys = Object.keys(data.devotionals || {});

        for (const devId of devKeys) {
          const group = data.devotionals[devId];
          groups.push({
            devotionalId: devId,
            title: group.title || `Devotional ${devId}`,
            date: group.createdTime || '',
            files: group.files,
            totalSize: group.totalSize,
          });
        }
        
        groups.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setDevotionals(groups);
      } else {
        onToast(data.error || 'Failed to load storage files', 'error');
      }
    } catch {
      onToast('Network error loading storage files', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchWorkerUsage = async () => {
    try {
      const res = await fetch('/api/admin/cloudflare/worker-usage');
      const data = await res.json();
      if (res.ok) {
        setWorkerUsage(data);
      }
    } catch {
      // Non-fatal: the card renders a graceful fallback if this stays null.
    }
  };

  useEffect(() => {
    fetchStorageData();
    fetchWorkerUsage();
  }, []);

  const handleSelectAll = () => {
    if (selectedIds.length === devotionals.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(devotionals.map((d) => d.devotionalId));
    }
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Are you sure you want to delete all audio files for the ${selectedIds.length} selected devotionals? This will delete the MP3 files from Cloudflare R2 and reset their audio status.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch('/api/admin/audio/files/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devotionalIds: selectedIds }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast(`Successfully deleted audio for ${data.deleted} devotionals.`, 'success');
        setSelectedIds([]);
        fetchStorageData();
      } else {
        onToast(data.error || 'Failed to delete audio', 'error');
      }
    } catch {
      onToast('Network error during bulk delete', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteBeforeDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteBeforeDate) return;

    // Find devotionals that match
    const cutoff = new Date(deleteBeforeDate);
    const toDelete = devotionals.filter((d) => {
      const dDate = new Date(d.date || d.devotionalId); // fallback to ID if date string empty
      return !isNaN(dDate.getTime()) && dDate < cutoff;
    });

    if (toDelete.length === 0) {
      onToast('No audio found older than the selected date.', 'info');
      return;
    }

    if (!confirm(`Are you sure you want to delete all audio files for ${toDelete.length} devotionals created before ${deleteBeforeDate}? This action is permanent.`)) {
      return;
    }

    setIsDeleting(true);
    const ids = toDelete.map((d) => d.devotionalId);
    try {
      const res = await fetch('/api/admin/audio/files/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devotionalIds: ids }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast(`Cleaned up audio for ${data.deleted} older devotionals.`, 'success');
        setDeleteBeforeDate('');
        fetchStorageData();
      } else {
        onToast(data.error || 'Failed to clean up audio', 'error');
      }
    } catch {
      onToast('Network error during cleanup', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6">
      {/* Connection Verification Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface border border-rule p-4 rounded relative overflow-hidden">
        <div>
          <h2 className="text-[15px] font-semibold text-ink flex items-center gap-1.5">
            <Database size={13} className="text-gold-ink" />
            Cloudflare R2 storage
          </h2>
          <p className="text-[13px] text-ink-2 mt-0.5">
            Where the narration files are stored. Test the connection after changing its keys.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {connectionStatus === 'success' && (
            <span className="text-[13px] font-semibold text-ok bg-ok-wash border border-[#bcd9c6] px-2.5 py-1 rounded">
              Connected
            </span>
          )}
          {connectionStatus === 'failed' && (
            <span className="text-[13px] font-semibold text-bad bg-bad-wash border border-[#ecc2bd] px-2.5 py-1 rounded max-w-xs truncate" title={connectionError}>
              Could not connect
            </span>
          )}
          <button
            onClick={handleTestConnection}
            disabled={isTestingConnection}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-rule-2 bg-surface px-3 text-[13px] font-medium text-ink hover:bg-white hover:border-[#bfb3a1] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isTestingConnection ? <Loader2 size={11} className="animate-spin" /> : <Database size={11} />}
            {isTestingConnection ? 'Testing…' : 'Test connection'}
          </button>
        </div>
      </div>

      {/* Overview stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-rule rounded p-5 relative overflow-hidden">
          <p className="text-[13px] text-ink-2 mb-2">Storage used</p>
          <div className="flex items-baseline gap-2">
            <span className="tnum text-[22px] font-medium text-ink">
              {stats ? formatSize(stats.totalSizeBytes) : '0 MB'}
            </span>
            <span className="text-[13px] text-ink-2">of 10 GB free</span>
          </div>
          {stats && (
            <div className="mt-3 space-y-1">
              <div className="w-full bg-[#ebe4d8] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-ink h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(stats.usagePct, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[13px] text-ink-2">
                <span>{stats.usagePct.toFixed(2)}% used</span>
                <span>10 GB limit</span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-surface border border-rule rounded p-5 relative overflow-hidden">
          <p className="text-[13px] text-ink-2 mb-2">Audio files</p>
          <span className="tnum text-[22px] font-medium text-ink">
            {stats ? stats.fileCount : 0}
          </span>
          <p className="text-[13px] text-ink-2 mt-1">6 files per devotional section</p>
        </div>

        <div className="bg-surface border border-rule rounded p-5 relative overflow-hidden">
          <p className="text-[13px] text-ink-2 mb-2">Devotionals with audio</p>
          <span className="tnum text-[22px] font-medium text-ink">{devotionals.length}</span>
          <p className="text-[13px] text-ink-2 mt-1">Average {(stats && devotionals.length > 0 ? formatSize(stats.totalSizeBytes / devotionals.length) : '0 MB')} per day</p>
        </div>

        {/* Cloudflare Workers requests today */}
        <div className="bg-surface border border-rule rounded p-5 relative overflow-hidden">
          <p className="text-[13px] text-ink-2 mb-2 flex items-center gap-1.5">
            <Activity size={11} className="text-gold-ink" />
            Delivery requests today
          </p>

          {workerUsage && workerUsage.configured ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="tnum text-[22px] font-medium text-ink">
                  {workerUsage.requestsToday.toLocaleString()}
                </span>
                <span className="text-[13px] text-ink-2">
                  / {workerUsage.dailyLimit.toLocaleString()} (Free Tier)
                </span>
              </div>
              <div className="mt-3 space-y-1">
                <div className="w-full bg-[#ebe4d8] rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      workerUsage.usagePct >= 90
                        ? 'bg-bad'
                        : workerUsage.usagePct >= 70
                        ? 'bg-attn-mark'
                        : 'bg-ink'
                    }`}
                    style={{ width: `${Math.min(workerUsage.usagePct, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[13px] text-ink-2">
                  <span>{workerUsage.usagePct.toFixed(2)}% used</span>
                  <span>
                    {workerUsage.errorsToday > 0
                      ? `${workerUsage.errorsToday.toLocaleString()} errors`
                      : 'resets 00:00 UTC'}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-2 mt-1">
              <AlertTriangle size={13} className="text-attn mt-0.5 shrink-0" />
              <p className="text-[13px] text-ink-2 leading-relaxed">
                {workerUsage?.message ||
                  'Add CLOUDFLARE_API_TOKEN (Account Analytics → Read) to track Worker request usage.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Storage controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-surface border border-rule rounded p-4">
        {/* Bulk Delete */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleBulkDelete}
            disabled={selectedIds.length === 0 || isDeleting}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-rule-2 bg-surface px-3 text-[13px] font-medium text-bad hover:bg-bad-wash hover:border-[#ecc2bd] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
            Delete selected ({selectedIds.length})
          </button>
        </div>

        {/* Delete before date */}
        <form onSubmit={handleDeleteBeforeDate} className="flex items-center gap-2">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-2">
              <Calendar size={12} />
            </span>
            <input
              type="date"
              value={deleteBeforeDate}
              onChange={(e) => setDeleteBeforeDate(e.target.value)}
              className="bg-white border border-rule rounded pl-8 pr-3 py-1.5 text-[13px] text-ink focus-visible:outline-none focus:border-gold-ink"
              required
            />
          </div>
          <button
            type="submit"
            disabled={!deleteBeforeDate || isDeleting}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-rule-2 bg-surface px-3 text-[13px] font-medium text-bad hover:bg-bad-wash hover:border-[#ecc2bd] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Delete audio older than this
          </button>
        </form>
      </div>

      {/* Files List */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-ink">
          Audio by devotional
        </h2>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 text-ink-2">
            <Loader2 className="animate-spin text-gold-ink mb-3" size={24} />
            <span className="text-[13px]">Listing storage bucket...</span>
          </div>
        ) : devotionals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-rule rounded bg-surface text-ink-2 text-center">
            <HardDrive size={24} className="mb-2 opacity-40 text-gold-ink" />
            <p className="text-[15px] font-medium text-ink">No audio files</p>
            <p className="text-[13px] max-w-xs mt-1">
              Audio files will appear here as they are generated for devotionals.
            </p>
          </div>
        ) : (
          <div className="border border-rule rounded overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface border-b border-rule text-ink-2 text-[13px]">
                  <th className="py-3 px-4 w-10 text-center">
                    <button
                      onClick={handleSelectAll}
                      className="text-ink-2 hover:text-gold-ink transition-colors"
                    >
                      {selectedIds.length === devotionals.length ? (
                        <CheckSquare size={14} className="text-gold-ink" />
                      ) : (
                        <Square size={14} />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold">Devotional</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold text-center">Files</th>
                  <th className="py-3 px-4 font-semibold text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-ink">
                {devotionals.map((dev) => {
                  const isSelected = selectedIds.includes(dev.devotionalId);
                  return (
                    <tr
                      key={dev.devotionalId}
                      className={`hover:bg-surface transition-colors ${
                        isSelected ? 'bg-gold-wash text-gold-ink' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleSelectRow(dev.devotionalId)}
                          className="text-ink-2 hover:text-gold-ink transition-colors"
                        >
                          {isSelected ? (
                            <CheckSquare size={14} className="text-gold-ink" />
                          ) : (
                            <Square size={14} />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-reading text-sm text-ink">{dev.title}</div>
                        <div className="font-mono text-[13px] opacity-40 mt-0.5">{dev.devotionalId}</div>
                      </td>
                      <td className="py-3 px-4">
                        {dev.date ? formatShortDate(dev.date) : 'From Facebook'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        {dev.files.length} / 6
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-ink">
                        {formatSize(dev.totalSize)}
                      </td>
                    </tr>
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
