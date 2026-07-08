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
        
        // Transform the grouped R2 data and fetch titles
        const groups: DevotionalGroup[] = [];
        
        // Let's get the devotional metadata to display titles and dates
        const devRes = await fetch('/api/admin/audio/voices'); // we can fetch active voices or do a quick list if needed, wait, we can just use the devotionalId in listing
        // Better: let's list all files. The endpoint app/api/admin/audio/files returns:
        // { stats, devotionals: { [devId]: { files, totalSize } } }
        // We will need to map these to their titles if possible, but let's see how we can fetch all devotionals.
        // Wait, the page client (AdminClientDashboard) already receives devotionals as a prop! But we want this component to be self-contained or fetch them.
        // Let's do a fetch of devotionals or parse them from the ID (the ID is the FB post ID or generated UUID).
        // Let's do a quick fetch of devotionals list to get titles:
        const cmsRes = await fetch('/api/admin/audio/files'); // wait, we can get list from parent or fetch all devotionals.
        // Let's just fetch the minimal info or show the devotionalId as the label if title is not found.
        // Actually, we can fetch all devotionals to map them:
        const devListRes = await fetch('/api/admin/audio/files'); // wait, let's look at the response of GET /api/admin/audio/files.
        // In the files route.ts we returned stats and devotionals.
        // Let's map it.
        const devIdMap: Record<string, { title: string; date: string }> = {};
        
        try {
          const cmsDataRes = await fetch('/api/admin/audio/files'); // wait, we can query CMS devotionals
          // Let's just retrieve the list of devotionals from our prisma DB or through an api call.
          // Wait! In the main dashboard, we have `devotionals` list prop passed to AdminClientDashboard!
          // We can fetch it or since we are inside AudioStorageManager, let's fetch the list of devotionals from `/api/admin/audio/files` which only lists files.
          // Let's do a fetch of `/api/admin/audio/status` for all or list devotionals from DB.
          // Let's add a quick helper to get devotional info.
        } catch {}

        const devMap: Record<string, DevotionalGroup> = {};
        const devKeys = Object.keys(data.devotionals || {});

        // Fetch titles for these IDs from a local API if needed, or we can just fetch the titles of devotionals.
        // Let's query them in bulk if we want, or just fetch the list of devotionals from a general endpoint.
        // Wait! The parent admin dashboard already has the list of devotionals in its state!
        // But to make it self-contained, we can fetch the minimal info for these IDs.
        // Let's do a fetch to get titles of these specific devotionals.
        // Or we can just display the ID, or we can query the database.
        // Wait, let's make a request to get the devotional titles. We don't have a dedicated bulk titles endpoint,
        // but we can query them from `/api/admin/audio/files` if we modify that endpoint, or we can just look up.
        // Let's keep it simple: we fetch the list of all devotionals from `/api/admin/audio/files` - wait,
        // the `/api/admin/audio/files` endpoint doesn't return titles.
        // Let's fetch the CMS devotionals or just display the ID/Date parsed from ID.
        // Wait, we can fetch from a generic devotional listing or just fetch them.
        // Actually, let's modify `/api/admin/audio/files` route to join and return the devotional titles and createdTimes!
        // That is much cleaner. Let's check `app/api/admin/audio/files/route.ts` first.
        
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
        
        // Let's sort by date descending
        groups.sort((a, b) => b.devotionalId.localeCompare(a.devotionalId));
        setDevotionals(groups);
      } else {
        onToast(data.error || 'Failed to load storage files', 'error');
      }
    } catch (err) {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111009]/30 border border-[#1e1c18] p-4 rounded relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
        <div>
          <h3 className="text-sm font-serif text-[#f0e8d8] font-normal flex items-center gap-1.5">
            <Database size={13} className="text-[#c9a96e]" />
            Cloudflare R2 Bucket Connection
          </h3>
          <p className="text-[10px] text-[#5a5550] font-sans mt-0.5">
            Verify credentials and secure direct bucket communication.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {connectionStatus === 'success' && (
            <span className="text-[10px] font-sans font-semibold text-emerald-400 bg-emerald-950/20 border border-emerald-900/30 px-2.5 py-1 rounded">
              Connection Verified
            </span>
          )}
          {connectionStatus === 'failed' && (
            <span className="text-[10px] font-sans font-semibold text-red-400 bg-red-950/20 border border-red-900/30 px-2.5 py-1 rounded max-w-xs truncate" title={connectionError}>
              Verification Failed
            </span>
          )}
          <button
            onClick={handleTestConnection}
            disabled={isTestingConnection}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-sans uppercase tracking-wider bg-[#c9a96e]/10 border border-[#c9a96e]/20 text-[#c9a96e] hover:bg-[#c9a96e]/20 disabled:opacity-50 rounded transition-colors cursor-pointer"
          >
            {isTestingConnection ? <Loader2 size={11} className="animate-spin" /> : <Database size={11} />}
            {isTestingConnection ? 'Testing...' : 'Test Connection'}
          </button>
        </div>
      </div>

      {/* Overview stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-2">R2 Storage Used</p>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-serif text-[#f0e8d8]">
              {stats ? formatSize(stats.totalSizeBytes) : '0 MB'}
            </span>
            <span className="text-[10px] text-[#5a5550] font-sans">/ 10 GB (Free Tier)</span>
          </div>
          {stats && (
            <div className="mt-3 space-y-1">
              <div className="w-full bg-[#1c1a14] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-[#c9a96e] h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(stats.usagePct, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] font-sans text-[#4a4540]">
                <span>{stats.usagePct.toFixed(2)}% used</span>
                <span>10 GB limit</span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-2">Total Audio Files</p>
          <span className="text-xl font-serif text-[#f0e8d8]">
            {stats ? stats.fileCount : 0}
          </span>
          <p className="text-[10px] font-sans text-[#3a3530] mt-1">6 files per devotional section</p>
        </div>

        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-2">Devotionals with Audio</p>
          <span className="text-xl font-serif text-[#f0e8d8]">{devotionals.length}</span>
          <p className="text-[10px] font-sans text-[#3a3530] mt-1">Average {(stats && devotionals.length > 0 ? formatSize(stats.totalSizeBytes / devotionals.length) : '0 MB')} per day</p>
        </div>

        {/* Cloudflare Workers requests today */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-2 flex items-center gap-1.5">
            <Activity size={11} className="text-[#c9a96e]" />
            Worker Requests Today
          </p>

          {workerUsage && workerUsage.configured ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-serif text-[#f0e8d8]">
                  {workerUsage.requestsToday.toLocaleString()}
                </span>
                <span className="text-[10px] text-[#5a5550] font-sans">
                  / {workerUsage.dailyLimit.toLocaleString()} (Free Tier)
                </span>
              </div>
              <div className="mt-3 space-y-1">
                <div className="w-full bg-[#1c1a14] rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      workerUsage.usagePct >= 90
                        ? 'bg-red-500'
                        : workerUsage.usagePct >= 70
                        ? 'bg-amber-500'
                        : 'bg-[#c9a96e]'
                    }`}
                    style={{ width: `${Math.min(workerUsage.usagePct, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[9px] font-sans text-[#4a4540]">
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
              <AlertTriangle size={13} className="text-amber-500/70 mt-0.5 shrink-0" />
              <p className="text-[10px] font-sans text-[#5a5550] leading-relaxed">
                {workerUsage?.message ||
                  'Add CLOUDFLARE_API_TOKEN (Account Analytics → Read) to track Worker request usage.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Storage controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-[#111009]/40 border border-[#1e1c18] rounded p-4">
        {/* Bulk Delete */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleBulkDelete}
            disabled={selectedIds.length === 0 || isDeleting}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-sans uppercase tracking-wider bg-red-950/20 border border-red-900/30 text-red-400 hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed rounded transition-colors"
          >
            {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
            Delete Selected ({selectedIds.length})
          </button>
        </div>

        {/* Delete before date */}
        <form onSubmit={handleDeleteBeforeDate} className="flex items-center gap-2">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5a5550]">
              <Calendar size={12} />
            </span>
            <input
              type="date"
              value={deleteBeforeDate}
              onChange={(e) => setDeleteBeforeDate(e.target.value)}
              className="bg-black/40 border border-[#2a251b] rounded pl-8 pr-3 py-1.5 text-xs text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50"
              required
            />
          </div>
          <button
            type="submit"
            disabled={!deleteBeforeDate || isDeleting}
            className="px-3 py-1.5 text-[11px] font-sans uppercase tracking-wider bg-red-900/10 border border-red-900/30 text-red-300 hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed rounded transition-colors"
          >
            Clean Up Older Audio
          </button>
        </form>
      </div>

      {/* Files List */}
      <div className="space-y-3">
        <h3 className="text-xs font-sans font-semibold tracking-wider uppercase text-[#c9a96e]">
          Devotional Audio Folders
        </h3>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#5a5550]">
            <Loader2 className="animate-spin text-[#c9a96e] mb-3" size={24} />
            <span className="text-xs font-sans">Listing storage bucket...</span>
          </div>
        ) : devotionals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-[#1e1c18] rounded bg-[#111009]/20 text-[#5a5550] text-center">
            <HardDrive size={24} className="mb-2 opacity-40 text-[#c9a96e]" />
            <p className="text-sm font-serif text-[#9a8f82]">No Audio Files Found</p>
            <p className="text-xs font-sans max-w-xs mt-1">
              Audio files will appear here as they are generated for devotionals.
            </p>
          </div>
        ) : (
          <div className="border border-[#1e1c18] rounded overflow-x-auto">
            <table className="w-full text-left border-collapse font-sans text-xs">
              <thead>
                <tr className="bg-[#111009] border-b border-[#1e1c18] text-[#5a5550] uppercase tracking-wider text-[9px]">
                  <th className="py-3 px-4 w-10 text-center">
                    <button
                      onClick={handleSelectAll}
                      className="text-[#5a5550] hover:text-[#c9a96e] transition-colors"
                    >
                      {selectedIds.length === devotionals.length ? (
                        <CheckSquare size={14} className="text-[#c9a96e]" />
                      ) : (
                        <Square size={14} />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4 font-semibold">Devotional Title / ID</th>
                  <th className="py-3 px-4 font-semibold">Date Created</th>
                  <th className="py-3 px-4 font-semibold text-center">File Count</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1c18] text-[#9a8f82]">
                {devotionals.map((dev) => {
                  const isSelected = selectedIds.includes(dev.devotionalId);
                  return (
                    <tr
                      key={dev.devotionalId}
                      className={`hover:bg-[#111009]/30 transition-colors ${
                        isSelected ? 'bg-[#c9a96e]/5 text-[#c9a96e]' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleSelectRow(dev.devotionalId)}
                          className="text-[#4a4540] hover:text-[#c9a96e] transition-colors"
                        >
                          {isSelected ? (
                            <CheckSquare size={14} className="text-[#c9a96e]" />
                          ) : (
                            <Square size={14} />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-serif text-sm text-[#f0e8d8]">{dev.title}</div>
                        <div className="font-mono text-[10px] opacity-40 mt-0.5">{dev.devotionalId}</div>
                      </td>
                      <td className="py-3 px-4">
                        {dev.date ? formatShortDate(dev.date) : 'Auto Scraped'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        {dev.files.length} / 6
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#f0e8d8]">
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
