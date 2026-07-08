"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Plus,
  Settings,
  FlaskConical,
  History,
  RefreshCw,
  Database,
  Bell,
  Key,
  LogOut,
  ChevronRight,
  X,
  Save,
  Trash2,
  Edit3,
  Check,
  AlertCircle,
  Eye,
  RotateCcw,
  ExternalLink,
  ChevronLeft,
  ChevronDown,
  Loader2,
  DownloadCloud,
  BookMarked,
  Zap,
  Activity,
  Menu,
  CalendarClock,
  BarChart3,
  Volume2,
} from 'lucide-react';
import { formatScheduleStamp, formatShortDate, formatCountdown } from '@/lib/format/date';
import AudioManagementPanel from './admin/AudioManagementPanel';
import AudioStorageManager from './admin/AudioStorageManager';
import VoicePoolManager from './admin/VoicePoolManager';
import AudioGenerationLogs from './admin/AudioGenerationLogs';

// ─── Types ───────────────────────────────────────────────────────────────────

interface CronLog {
  id: string;
  status: string;
  triggeredAt: string;
  postsSynced: number;
  errorMessage: string | null;
}

interface ScriptureVerse {
  id: string;
  translation: string;
  reference: string;
  verseText: string;
}

interface Devotional {
  id: string;
  createdTime: string;
  title: string;
  scripture: string;
  verses: string[];
  content: string;
  prayer: string;
  reflectionQuestions: string[];
  permalinkUrl?: string;
  scriptureVerses?: ScriptureVerse[];
  publishAt?: string | null;  // ADD THIS
  audioStatus?: string | null;
  audioVoiceId?: string | null;
}

interface PushCampaign {
  id: string;
  title: string;
  body: string;
  url: string | null;
  recipients: number;
  delivered: number;
  clicked: number;
  createdAt: string;
}

interface AdminClientDashboardProps {
  logs: CronLog[];
  devotionals: Devotional[];
  pushCampaigns: PushCampaign[];
  tokenCreatedAt: string | null;
  dbStatus: string;
  totalDevotionals: number;
  configuredWebhookUrl: string | null;
  configuredAnnouncementActive: boolean;
  configuredAnnouncementText: string;
}

type View = 'overview' | 'cms' | 'scheduled' | 'create' | 'settings' | 'tester' | 'logs' | 'push' | 'audio';

// ─── Notification Banner ──────────────────────────────────────────────────────

function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error' | 'info'; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 5000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  const colors = {
    success: 'bg-emerald-900/80 border-emerald-700/50 text-emerald-200',
    error: 'bg-red-900/80 border-red-700/50 text-red-200',
    info: 'bg-[#2a2218]/80 border-[#c9a96e]/30 text-[#c9a96e]',
  };
  const icons = {
    success: <Check size={14} className="flex-shrink-0" />,
    error: <AlertCircle size={14} className="flex-shrink-0" />,
    info: <Bell size={14} className="flex-shrink-0" />,
  };

  return (
    <div className={`fixed top-5 right-5 z-[200] flex items-center gap-3 px-4 py-3 rounded border backdrop-blur-sm shadow-xl text-sm font-sans max-w-sm animate-in ${colors[type]}`}>
      {icons[type]}
      <span className="flex-1">{message}</span>
      <button onClick={onDismiss} className="opacity-60 hover:opacity-100 transition-opacity ml-2">
        <X size={13} />
      </button>
    </div>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

const navItems: { id: View; label: string; icon: React.ReactNode; description: string }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} />, description: 'System health & stats' },
  { id: 'cms', label: 'Content Manager', icon: <BookOpen size={16} />, description: 'Edit devotionals' },
  { id: 'scheduled', label: 'Scheduled', icon: <CalendarClock size={16} />, description: 'Upcoming publish queue' },
  { id: 'create', label: 'New Devotional', icon: <Plus size={16} />, description: 'Manually create entry' },
  { id: 'tester', label: 'Parser Tester', icon: <FlaskConical size={16} />, description: 'Test scraper regex' },
  { id: 'logs', label: 'Sync Logs', icon: <History size={16} />, description: 'Execution history' },
  { id: 'push', label: 'Push Analytics', icon: <BarChart3 size={16} />, description: 'Notification stats' },
  { id: 'audio', label: 'Audio Narration', icon: <Volume2 size={16} />, description: 'TTS pool & file CRUD' },
  { id: 'settings', label: 'Settings', icon: <Settings size={16} />, description: 'Tokens & webhooks' },
];

function Sidebar({ activeView, setView, onLogout, isCollapsed, setIsCollapsed }: {
  activeView: View;
  setView: (v: View) => void;
  onLogout: () => void;
  isCollapsed: boolean;
  setIsCollapsed: (v: boolean) => void;
}) {
  return (
    <aside className={`hidden lg:flex flex-col border-r border-[#1e1c18] bg-[#0c0b09] transition-all duration-300 ${isCollapsed ? 'w-[60px]' : 'w-[220px]'} flex-shrink-0`}>
      {/* Logo / Header */}
      <div className={`flex items-center border-b border-[#1e1c18] h-14 px-3 gap-3 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
        {!isCollapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-sm bg-[#c9a96e]/10 border border-[#c9a96e]/30 flex items-center justify-center flex-shrink-0">
              <BookMarked size={11} className="text-[#c9a96e]" />
            </div>
            <span className="text-[11px] font-sans font-semibold tracking-widest uppercase text-[#c9a96e] truncate">LWNRA</span>
          </div>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] transition-colors flex-shrink-0"
        >
          <Menu size={13} />
        </button>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              title={isCollapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-sm text-left transition-all duration-150 group ${
                isActive
                  ? 'bg-[#c9a96e]/10 text-[#c9a96e] border border-[#c9a96e]/20'
                  : 'text-[#5a5550] hover:text-[#a09080] hover:bg-[#1a1815] border border-transparent'
              }`}
            >
              <span className={`flex-shrink-0 transition-colors ${isActive ? 'text-[#c9a96e]' : 'text-[#4a4540] group-hover:text-[#8a7f72]'}`}>
                {item.icon}
              </span>
              {!isCollapsed && (
                <span className="text-[11px] font-sans font-medium tracking-wide truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="border-t border-[#1e1c18] p-2">
        <button
          onClick={onLogout}
          title={isCollapsed ? 'Sign Out' : undefined}
          className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-sm text-[#5a5550] hover:text-red-400 hover:bg-red-900/10 transition-all duration-150 ${isCollapsed ? 'justify-center' : ''}`}
        >
          <LogOut size={15} className="flex-shrink-0" />
          {!isCollapsed && <span className="text-[11px] font-sans font-medium tracking-wide">Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub, status }: { label: string; value: string; sub?: string; status?: 'ok' | 'warn' | 'bad' | 'neutral' }) {
  const dot = status === 'ok' ? 'bg-emerald-500' : status === 'warn' ? 'bg-amber-500' : status === 'bad' ? 'bg-red-500' : 'bg-[#4a4540]';
  return (
    <div className="relative bg-[#111009] border border-[#1e1c18] rounded p-5 overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
      <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-3">{label}</p>
      <div className="flex items-center gap-2">
        {status && <span className={`w-1.5 h-1.5 rounded-full ${dot} ${status === 'ok' ? 'shadow-[0_0_6px_currentColor]' : ''}`} />}
        <span className="text-xl font-serif font-normal text-[#f0e8d8]">{value}</span>
      </div>
      {sub && <p className="text-[10px] font-sans text-[#3a3530] mt-1.5">{sub}</p>}
    </div>
  );
}

// ─── Page Header ─────────────────────────────────────────────────────────────

function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-[#1e1c18]">
      <div>
        <h1 className="text-2xl font-serif font-normal text-[#f0e8d8] tracking-tight">{title}</h1>
        {description && <p className="text-sm font-sans text-[#5a5550] mt-1">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">{children}</div>}
    </div>
  );
}

// ─── Overview View ────────────────────────────────────────────────────────────

function OverviewView({
  logs, devotionals, tokenCreatedAt, dbStatus, totalDevotionals, onSync, onBackfill, isSyncing, isBackfilling,
  connections, isLoadingConnections
}: {
  logs: CronLog[];
  devotionals: Devotional[];
  tokenCreatedAt: string | null;
  dbStatus: string;
  totalDevotionals: number;
  onSync: () => void;
  onBackfill: () => void;
  isSyncing: boolean;
  isBackfilling: boolean;
  connections: any;
  isLoadingConnections: boolean;
}) {
  const [isMounted, setIsMounted] = useState(false);
  const [mountedAt, setMountedAt] = useState<number | null>(null);

  useEffect(() => {
    setIsMounted(true);
    setMountedAt(Date.now());
  }, []);

  const lastLog = logs[0];
  const successCount = logs.filter(l => l.status === 'SUCCESS').length;
  const failCount = logs.filter(l => l.status !== 'SUCCESS').length;

  const getTokenLife = (currentTime: number) => {
    if (!tokenCreatedAt) return { text: 'Using .env token', status: 'neutral' as const };
    const created = new Date(tokenCreatedAt);
    const expiry = new Date(created.getTime() + 60 * 24 * 60 * 60 * 1000);
    const days = Math.ceil((expiry.getTime() - currentTime) / (1000 * 60 * 60 * 24));
    if (days <= 0) return { text: 'Expired', status: 'bad' as const };
    if (days <= 7) return { text: `Expires in ${days}d`, status: 'warn' as const };
    return { text: `${days} days remaining`, status: 'ok' as const };
  };

  const tokenLife = (isMounted && mountedAt) ? getTokenLife(mountedAt) : { text: 'Loading...', status: 'neutral' as const };

  const formatSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 MB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" description="System health, sync status, and pipeline controls.">
        <button
          onClick={onBackfill}
          disabled={isBackfilling}
          className="flex items-center gap-2 px-3 py-2 text-[11px] font-sans uppercase tracking-wider border border-[#2a2520] text-[#8a7f72] hover:border-[#c9a96e]/40 hover:text-[#c9a96e] disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
        >
          {isBackfilling ? <Loader2 size={12} className="animate-spin" /> : <Database size={12} />}
          {isBackfilling ? 'Backfilling...' : 'Backfill Scriptures'}
        </button>
        <button
          onClick={onSync}
          disabled={isSyncing}
          className="flex items-center gap-2 px-4 py-2 text-[11px] font-sans uppercase tracking-wider bg-transparent border border-[#c9a96e]/40 text-[#c9a96e] hover:bg-[#c9a96e]/10 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-all"
        >
          {isSyncing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          {isSyncing ? 'Syncing...' : 'Sync Feed'}
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Database"
          value={dbStatus}
          sub={`${totalDevotionals.toLocaleString()} devotionals`}
          status={dbStatus === 'CONNECTED' ? 'ok' : 'bad'}
        />
        <StatCard
          label="Last Sync"
          value={lastLog ? lastLog.status : 'No runs'}
          sub={lastLog && isMounted
            ? new Date(lastLog.triggeredAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
            : 'Nothing logged yet'}
          status={lastLog ? (lastLog.status === 'SUCCESS' ? 'ok' : 'bad') : 'neutral'}
        />
        <StatCard
          label="Success Rate"
          value={logs.length ? `${Math.round((successCount / logs.length) * 100)}%` : '—'}
          sub={`${successCount} passed · ${failCount} failed`}
          status={failCount === 0 ? 'ok' : failCount > successCount ? 'bad' : 'warn'}
        />
        <StatCard
          label="FB Token"
          value={tokenLife.text}
          sub="Long-lived page token · 60d lifespan"
          status={tokenLife.status}
        />
      </div>

      {/* Audio Pipeline Health */}
      <div>
        <h3 className="text-[10px] tracking-[0.2em] font-sans font-semibold uppercase text-[#c9a96e] mb-4">
          Audio Pipeline Status
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Cloudflare R2 Card */}
          <div className="relative bg-[#111009] border border-[#1e1c18] rounded p-5 overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-3">Cloudflare R2 Bucket</p>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${isLoadingConnections ? 'bg-amber-500 animate-pulse' : connections?.r2.connected ? 'bg-emerald-500 shadow-[0_0_5px_#10b981]' : 'bg-red-500'}`} />
                <span className="text-xl font-serif font-normal text-[#f0e8d8]">
                  {isLoadingConnections ? 'Checking...' : connections?.r2.connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              {!isLoadingConnections && connections?.r2.connected && (
                <span className="text-xs text-[#5a5550] font-sans">
                  {connections.r2.fileCount} files · {formatSize(connections.r2.totalSizeBytes)}
                </span>
              )}
            </div>
            {!isLoadingConnections && !connections?.r2.connected && (
              <p className="text-[10px] font-sans text-red-400 mt-2 truncate" title={connections?.r2.error}>{connections?.r2.error || 'Connection failed'}</p>
            )}
            {!isLoadingConnections && connections?.r2.connected && (
              <div className="mt-3">
                <div className="w-full bg-[#1c1a14] rounded-full h-1 overflow-hidden">
                  <div className="bg-[#c9a96e] h-1 rounded-full" style={{ width: `${connections.r2.usagePct}%` }} />
                </div>
                <div className="flex justify-between text-[8px] font-sans text-[#4a4540] mt-1.5">
                  <span>{connections.r2.usagePct.toFixed(2)}% of free tier used</span>
                  <span>Limit: 10 GB</span>
                </div>
              </div>
            )}
          </div>

          {/* ElevenLabs Card */}
          <div className="relative bg-[#111009] border border-[#1e1c18] rounded p-5 overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-3">ElevenLabs TTS API</p>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${isLoadingConnections ? 'bg-amber-500 animate-pulse' : connections?.elevenlabs.connected ? 'bg-emerald-500 shadow-[0_0_5px_#10b981]' : 'bg-red-500'}`} />
                <span className="text-xl font-serif font-normal text-[#f0e8d8]">
                  {isLoadingConnections ? 'Checking...' : connections?.elevenlabs.connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              {!isLoadingConnections && connections?.elevenlabs.connected && (
                <span className="text-xs text-[#5a5550] font-sans capitalize">
                  Tier: {connections.elevenlabs.tier}
                </span>
              )}
            </div>
            {!isLoadingConnections && !connections?.elevenlabs.connected && (
              <p className="text-[10px] font-sans text-red-400 mt-2 truncate" title={connections?.elevenlabs.error}>{connections?.elevenlabs.error || 'Connection failed'}</p>
            )}
            {!isLoadingConnections && connections?.elevenlabs.connected && (
              <div className="mt-3">
                <div className="w-full bg-[#1c1a14] rounded-full h-1 overflow-hidden">
                  <div className="bg-[#c9a96e] h-1 rounded-full" style={{ width: `${connections.elevenlabs.usagePct}%` }} />
                </div>
                <div className="flex justify-between text-[8px] font-sans text-[#4a4540] mt-1.5">
                  <span>{connections.elevenlabs.characterCount.toLocaleString()} / {connections.elevenlabs.characterLimit.toLocaleString()} characters</span>
                  <span>{connections.elevenlabs.usagePct.toFixed(1)}% used</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sync histogram */}
      {logs.length > 0 && (
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-5">
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540] mb-4">Last {Math.min(logs.length, 20)} Executions</p>
          <div className="flex items-end gap-1 h-10">
            {logs.slice(0, 20).reverse().map((log) => (
              <div
                key={log.id}
                title={`${log.status} · ${log.triggeredAt}`}
                className={`flex-1 rounded-sm transition-opacity hover:opacity-80 cursor-default ${log.status === 'SUCCESS' ? 'bg-emerald-600/60' : 'bg-red-600/60'}`}
                style={{ height: log.status === 'SUCCESS' ? '100%' : '40%' }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Recent Log Summary */}
      {logs.length > 0 && (
        <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden">
          <div className="px-5 py-3 border-b border-[#1e1c18]">
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Recent Executions</p>
          </div>
          <div className="divide-y divide-[#1a1815]">
            {logs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${log.status === 'SUCCESS' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                  <span className={`text-xs font-sans font-medium ${log.status === 'SUCCESS' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {log.status}
                  </span>
                </div>
                <span className="text-[11px] font-sans text-[#4a4540]">
                  {isMounted ? new Date(log.triggeredAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                </span>
                <span className="text-[11px] font-sans text-[#5a5550]">
                  {log.status === 'SUCCESS' ? `+${log.postsSynced} synced` : (log.errorMessage?.slice(0, 40) ?? 'Unknown error')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CMS View ─────────────────────────────────────────────────────────────────

function CMSView({ devotionals, setDevotionals, onToast }: {
  devotionals: Devotional[];
  setDevotionals: React.Dispatch<React.SetStateAction<Devotional[]>>;
  onToast: (message: string, type: 'success' | 'error' | 'info') => void;
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFetchingVerses, setIsFetchingVerses] = useState(false);
  const [activeVerseTab, setActiveVerseTab] = useState('ESV');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openAudioId, setOpenAudioId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '', scripture: '', content: '', prayer: '',
    reflectionQuestions: '', createdTime: '',
    publishAt: '' as string | null,
    scriptureVersesRecord: {} as Record<string, string>,
  });

  const filtered = devotionals.filter(d =>
    d.title?.toLowerCase().includes(search.toLowerCase()) ||
    d.scripture?.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / perPage);
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

  const openEdit = (dev: Devotional) => {
    setEditingId(dev.id);
    const versesDict: Record<string, string> = {};
    dev.scriptureVerses?.forEach(sv => { versesDict[sv.translation] = sv.verseText; });
    setForm({
      title: dev.title || '',
      scripture: dev.scripture || '',
      content: dev.content || '',
      prayer: dev.prayer || '',
      reflectionQuestions: dev.reflectionQuestions?.join('\n') || '',
      createdTime: new Date(dev.createdTime).toISOString().slice(0, 16),
      publishAt: dev.publishAt ? new Date(dev.publishAt).toISOString().slice(0, 16) : '',
      scriptureVersesRecord: versesDict,
    });
    setActiveVerseTab('ESV');
  };

  const closeEdit = () => setEditingId(null);

  // Fetch all translations for the current scripture reference and fill the
  // verse text fields. Non-destructive: the admin reviews, then Saves.
  const handleFetchVerses = async () => {
    if (!form.scripture.trim() || isFetchingVerses) return;
    setIsFetchingVerses(true);
    try {
      const res = await fetch('/api/admin/scrape-devotional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: form.scripture.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not fetch verses for that reference.', 'error');
        return;
      }
      const verses: Record<string, string> = data.verses || {};
      setForm(f => ({ ...f, scriptureVersesRecord: { ...f.scriptureVersesRecord, ...verses } }));

      const fetched = Object.keys(verses);
      const failed = Object.keys(data.errors || {});
      if (failed.length > 0) {
        onToast(`Fetched ${fetched.join(', ')}. Failed: ${failed.join(', ')}. Review, then Save.`, 'info');
      } else {
        onToast(`Fetched ${fetched.join(', ')}. Review, then Save to persist.`, 'success');
      }
    } catch {
      onToast('Network error while fetching verses.', 'error');
    } finally {
      setIsFetchingVerses(false);
    }
  };

  const handleSave = async () => {
    if (!editingId) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/edit-devotional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingId, ...form }),
      });
      const data = await res.json();
      if (data.success) {
        setDevotionals(prev => prev.map(d => d.id === editingId ? data.devotional : d));
        onToast('Devotional saved successfully.', 'success');
        setEditingId(null);
        router.refresh();
      } else {
        onToast(data.error || 'Save failed.', 'error');
      }
    } catch {
      onToast('Network error during save.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsDeleting(true);
    try {
      const res = await fetch('/api/admin/delete-devotional', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (data.success) {
        setDevotionals(prev => prev.filter(d => d.id !== id));
        onToast('Devotional deleted.', 'success');
        setConfirmDeleteId(null);
        if (editingId === id) setEditingId(null);
        router.refresh();
      } else {
        onToast(data.error || 'Delete failed.', 'error');
      }
    } catch {
      onToast('Network error during delete.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const editingDev = devotionals.find(d => d.id === editingId);

  return (
    <div className="space-y-6">
      <PageHeader title="Content Manager" description={`${devotionals.length} devotionals in database · Use the search and list below to find and edit entries.`} />

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_480px] gap-6">
        {/* Left: Table */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search by title or scripture..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="w-full bg-[#0f0e0c] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors pr-8"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4a4540] hover:text-[#8a7f72]">
                  <X size={13} />
                </button>
              )}
            </div>
            <span className="text-[11px] font-sans text-[#4a4540] whitespace-nowrap">{filtered.length} results</span>
          </div>

          <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[620px] lg:min-w-0">
                <div className="grid grid-cols-[110px_1fr_80px_90px] gap-3 px-4 py-2.5 bg-[#0c0b09] border-b border-[#1e1c18]">
                  <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530]">Date</span>
              <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530]">Title</span>
              <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530] text-center">Audio</span>
              <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530] text-right">Actions</span>
            </div>

            <div className="divide-y divide-[#141210] max-h-[calc(100vh-320px)] overflow-y-auto">
              {paginated.length === 0 ? (
                <div className="px-4 py-10 text-center text-[#3a3530] font-sans text-sm italic">No devotionals found.</div>
              ) : paginated.map((dev) => {
                const isActive = editingId === dev.id;
                const isAudioOpen = openAudioId === dev.id;
                return (
                  <div key={dev.id} className="border-b border-[#141210]/50 last:border-b-0">
                    <div
                      className={`grid grid-cols-[110px_1fr_80px_90px] gap-3 px-4 py-3 items-center transition-colors ${isActive ? 'bg-[#c9a96e]/5 border-l-2 border-[#c9a96e]' : 'hover:bg-[#141210]'}`}
                    >
                      <span className="text-[11px] font-sans text-[#4a4540]">
                        {new Date(dev.createdTime).toLocaleDateString('en-PH', { month: 'short', day: '2-digit', year: 'numeric' })}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-serif text-[#d8d0c0] truncate">{dev.title}</p>
                        {dev.scripture && (
                          <p className="text-[10px] font-sans text-[#5a5550] truncate mt-0.5">{dev.scripture}</p>
                        )}
                        {dev.publishAt && new Date(dev.publishAt) > new Date() && (
                          <p className="text-[9px] font-sans text-amber-500/80 mt-0.5 flex items-center gap-1">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500/70" />
                            Scheduled — {new Date(dev.publishAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        )}
                      </div>

                      {/* Audio Status Column */}
                      <div className="text-center">
                        <button
                          onClick={() => setOpenAudioId(isAudioOpen ? null : dev.id)}
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans border transition-all cursor-pointer ${
                            dev.audioStatus === 'READY'
                              ? 'bg-emerald-950/40 text-emerald-400 border-emerald-900/30'
                              : dev.audioStatus === 'GENERATING'
                              ? 'bg-amber-950/20 text-amber-500 border-amber-900/10 animate-pulse'
                              : dev.audioStatus === 'FAILED'
                              ? 'bg-red-950/40 text-red-400 border-red-900/30'
                              : dev.audioStatus === 'PARTIAL'
                              ? 'bg-yellow-950/20 text-yellow-500 border-yellow-900/10'
                              : 'bg-black/40 border-[#1e1c18] text-[#4a4540] hover:border-[#c9a96e]/30'
                          }`}
                        >
                          {dev.audioStatus || 'NONE'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => isActive ? closeEdit() : openEdit(dev)}
                          className={`p-1.5 rounded transition-colors ${isActive ? 'text-[#c9a96e] bg-[#c9a96e]/10' : 'text-[#4a4540] hover:text-[#c9a96e] hover:bg-[#c9a96e]/5'}`}
                          title={isActive ? 'Close editor' : 'Edit'}
                        >
                          {isActive ? <ChevronRight size={13} /> : <Edit3 size={13} />}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(dev.id)}
                          className="p-1.5 rounded text-[#4a4540] hover:text-red-400 hover:bg-red-900/10 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    {isAudioOpen && (
                      <div className="px-4 pb-4">
                        <AudioManagementPanel
                          devotionalId={dev.id}
                          title={dev.title}
                          onToast={onToast}
                          onStatusChange={async () => {
                            try {
                              const res = await fetch(`/api/admin/audio/status/${dev.id}`);
                              const data = await res.json();
                              if (res.ok) {
                                setDevotionals(prev =>
                                  prev.map(d =>
                                    d.id === dev.id
                                      ? { ...d, audioStatus: data.audioStatus, audioVoiceId: data.voiceId }
                                      : d
                                  )
                                );
                              }
                            } catch {}
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#0c0b09] border-t border-[#1e1c18]">
                <span className="text-[10px] font-sans text-[#3a3530]">
                  {(page - 1) * perPage + 1}–{Math.min(page * perPage, filtered.length)} of {filtered.length}
                </span>
                <div className="flex gap-1.5">
                  <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                    className="px-2.5 py-1 text-[10px] font-sans uppercase tracking-wider border border-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors">
                    Prev
                  </button>
                  <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                    className="px-2.5 py-1 text-[10px] font-sans uppercase tracking-wider border border-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors">
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Editor Panel */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden flex flex-col">
          {!editingDev ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#3a3530]">
              <Edit3 size={28} className="mb-3 opacity-30" />
              <p className="font-sans text-sm">Select a devotional to edit</p>
              <p className="font-sans text-[11px] mt-1 opacity-60">Click the edit icon on any row to open the editor here</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1e1c18] bg-[#0f0e0c]">
                <div>
                  <p className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#c9a96e]">Editing</p>
                  <p className="text-sm font-serif text-[#d8d0c0] mt-0.5 truncate max-w-[260px]">{editingDev.title}</p>
                </div>
                <button onClick={closeEdit} className="p-1.5 rounded text-[#4a4540] hover:text-[#8a7f72] hover:bg-[#1a1815] transition-colors">
                  <X size={15} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Title + Date */}
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Title</label>
                    <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                      className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-serif text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Scripture Ref</label>
                      <input type="text" value={form.scripture} onChange={e => setForm(f => ({ ...f, scripture: e.target.value }))}
                        placeholder="e.g. John 3:16-18"
                        className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Date</label>
                      <input type="datetime-local" value={form.createdTime} onChange={e => setForm(f => ({ ...f, createdTime: e.target.value }))}
                        className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-sans text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors" />
                    </div>
                  </div>
                </div>

                {/* Scripture Verses Tabs */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Scripture Text</label>
                      <button
                        type="button"
                        onClick={handleFetchVerses}
                        disabled={isFetchingVerses || !form.scripture.trim()}
                        title="Fetch all translations from the scripture reference"
                        className="flex items-center gap-1 text-[9px] font-sans font-semibold tracking-widest uppercase px-2 py-1 rounded bg-[#1a1815] text-[#c9a96e] hover:bg-[#c9a96e] hover:text-[#141310] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#1a1815] disabled:hover:text-[#c9a96e] transition-colors"
                      >
                        {isFetchingVerses
                          ? <Loader2 size={11} className="animate-spin" />
                          : <DownloadCloud size={11} />}
                        {isFetchingVerses ? 'Fetching' : 'Fetch verses'}
                      </button>
                    </div>
                    <div className="flex gap-1">
                      {['ESV', 'NIV', 'NLT'].map(t => (
                        <button key={t} onClick={() => setActiveVerseTab(t)}
                          className={`text-[9px] px-2 py-1 rounded tracking-widest uppercase transition-colors ${activeVerseTab === t ? 'bg-[#c9a96e] text-[#141310] font-bold' : 'text-[#5a5550] hover:text-[#c9a96e] bg-[#1a1815]'}`}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea rows={5} value={form.scriptureVersesRecord[activeVerseTab] || ''}
                    onChange={e => setForm(f => ({ ...f, scriptureVersesRecord: { ...f.scriptureVersesRecord, [activeVerseTab]: e.target.value } }))}
                    placeholder={`Paste ${activeVerseTab} translation text here...`}
                    className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-serif text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-none leading-relaxed" />
                </div>

                {/* Content */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Exposition</label>
                  <textarea rows={8} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                    className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-serif text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-none leading-relaxed" />
                </div>

                {/* Reflection Questions */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Reflection Questions</label>
                  <p className="text-[10px] font-sans text-[#3a3530]">One question or Apply prompt per line.</p>
                  <textarea rows={5} value={form.reflectionQuestions} onChange={e => setForm(f => ({ ...f, reflectionQuestions: e.target.value }))}
                    className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-serif text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-none leading-relaxed" />
                </div>

                {/* Prayer */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Prayer</label>
                  <textarea rows={4} value={form.prayer} onChange={e => setForm(f => ({ ...f, prayer: e.target.value }))}
                    className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-3 py-2.5 text-sm font-serif italic text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-none leading-relaxed" />
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#1e1c18] bg-[#0f0e0c]">
                {editingDev.permalinkUrl && (
                  <a href={editingDev.permalinkUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[10px] font-sans text-[#5a5550] hover:text-[#c9a96e] transition-colors">
                    <ExternalLink size={11} /> View on Facebook
                  </a>
                )}
                {!editingDev.permalinkUrl && <div />}
                <button onClick={handleSave} disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 text-[11px] font-sans uppercase tracking-wider bg-[#c9a96e] text-[#0c0b09] font-semibold rounded hover:bg-[#d4b47a] disabled:opacity-60 disabled:cursor-not-allowed transition-colors">
                  {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirm Dialog */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-[#111009] border border-[#2a2520] rounded-lg p-6 max-w-sm w-full mx-4 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-red-900/30 border border-red-800/40 flex items-center justify-center">
                <Trash2 size={16} className="text-red-400" />
              </div>
              <div>
                <p className="text-sm font-sans font-semibold text-[#e0d8c8]">Delete Devotional</p>
                <p className="text-[11px] font-sans text-[#5a5550] mt-0.5">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-[12px] font-sans text-[#6a6058] mb-5 leading-relaxed">
              Are you sure you want to permanently delete &ldquo;{devotionals.find(d => d.id === confirmDeleteId)?.title}&rdquo;?
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 text-[11px] font-sans border border-[#2a2520] text-[#6a6058] hover:text-[#9a8f82] rounded transition-colors">
                Cancel
              </button>
              <button onClick={() => handleDelete(confirmDeleteId)} disabled={isDeleting}
                className="flex items-center gap-2 px-4 py-2 text-[11px] font-sans bg-red-700 hover:bg-red-600 text-white rounded transition-colors disabled:opacity-50">
                {isDeleting ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Create Devotional View ───────────────────────────────────────────────────

function CreateView({ onToast, onCreated }: {
  onToast: (m: string, t: 'success' | 'error' | 'info') => void;
  onCreated: (dev: Devotional) => void;
}) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    scripture: '',
    content: '',
    prayer: '',
    reflectionQuestions: '',
    createdTime: new Date().toISOString().slice(0, 16),
    publishAt: '',  // Empty means publish immediately
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim() || !form.prayer.trim()) {
      onToast('Title, exposition content, and prayer are required.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/create-devotional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`"${form.title}" created successfully.`, 'success');
        onCreated(data.devotional);
        setForm({ title: '', scripture: '', content: '', prayer: '', reflectionQuestions: '', createdTime: new Date().toISOString().slice(0, 16), publishAt: '' });
        router.refresh();
      } else {
        onToast(data.error || 'Creation failed.', 'error');
      }
    } catch {
      onToast('Network error during creation.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="New Devotional" description="Manually compose and publish a devotional without requiring the Facebook scraper." />

      <form onSubmit={handleCreate} className="space-y-6">
        {/* Core fields */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-6 space-y-5">
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Core Details</p>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Title <span className="text-red-500">*</span></label>
            <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Walking in Grace"
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-base font-serif text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors"
              required />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Scripture Reference</label>
              <input type="text" value={form.scripture} onChange={e => setForm(f => ({ ...f, scripture: e.target.value }))}
                placeholder="e.g. John 3:16-18"
                className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors" />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Publication Date</label>
              <input type="datetime-local" value={form.createdTime} onChange={e => setForm(f => ({ ...f, createdTime: e.target.value }))}
                className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors" />
            </div>
          </div>

          {/* Scheduling */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Schedule Publish Date <span className="text-[#3a3530] normal-case tracking-normal font-normal">(optional)</span></label>
            <p className="text-[10px] font-sans text-[#3a3530]">Leave empty to publish immediately. Set a future date to queue this devotional — it will not appear on the site until then.</p>
            <input
              type="datetime-local"
              value={form.publishAt}
              onChange={e => setForm(f => ({ ...f, publishAt: e.target.value }))}
              min={new Date().toISOString().slice(0, 16)}
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] focus:outline-none focus:border-[#c9a96e]/50 transition-colors"
            />
          </div>
        </div>

        {/* Content */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-6 space-y-5">
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Content</p>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Exposition <span className="text-red-500">*</span></label>
            <p className="text-[10px] font-sans text-[#3a3530]">The main devotional body — multiple paragraphs are encouraged.</p>
            <textarea rows={12} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
              placeholder="Write or paste the devotional body text here..."
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-serif text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-y leading-relaxed"
              required />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Reflection Questions & Apply</label>
            <p className="text-[10px] font-sans text-[#3a3530]">One entry per line. Can be questions ending in &ldquo;?&rdquo; or apply prompts.</p>
            <textarea rows={5} value={form.reflectionQuestions} onChange={e => setForm(f => ({ ...f, reflectionQuestions: e.target.value }))}
              placeholder={"How does today's passage challenge you?\nApply: Choose one person to encourage today."}
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-serif text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-y leading-relaxed" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Daily Prayer <span className="text-red-500">*</span></label>
            <textarea rows={5} value={form.prayer} onChange={e => setForm(f => ({ ...f, prayer: e.target.value }))}
              placeholder="Heavenly Father, ..."
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-serif italic text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-y leading-relaxed"
              required />
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-sans text-[#4a4540]">
            Scripture translations (ESV/NIV/NLT) will be auto-fetched after creation if a reference is provided.
          </p>
          <button type="submit" disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 font-sans text-[12px] uppercase tracking-wider bg-[#c9a96e] text-[#0c0b09] font-bold rounded hover:bg-[#d4b47a] disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-lg shadow-[#c9a96e]/10">
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            {isSaving ? 'Creating...' : 'Create Devotional'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Parser Tester View ───────────────────────────────────────────────────────

function ParserTesterView({ onToast }: { onToast: (m: string, t: 'success' | 'error' | 'info') => void }) {
  const [rawText, setRawText] = useState('');
  const [result, setResult] = useState<any | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const handleTest = async () => {
    if (!rawText.trim()) return;
    setIsTesting(true);
    setResult(null);
    try {
      const res = await fetch('/api/admin/test-parser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.devotional);
        onToast('Parsing succeeded.', 'success');
      } else {
        onToast(data.error || 'Parsing failed.', 'error');
      }
    } catch {
      onToast('Network error.', 'error');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parser Tester"
        description="Paste raw Facebook devotional post text and inspect how the scraper parser extracts each field. Nothing is saved."
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Input */}
        <div className="space-y-4">
          <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e1c18] bg-[#0c0b09]">
              <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Raw Input</p>
              {rawText && <button onClick={() => { setRawText(''); setResult(null); }} className="text-[10px] font-sans text-[#4a4540] hover:text-[#8a7f72] transition-colors">Clear</button>}
            </div>
            <textarea
              rows={22}
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              placeholder={"Paste the full Facebook post text here...\n\nThe parser expects:\n• 'Daily Devotional' in the text\n• A 'Read [Book Chapter:Verses]' line\n• A 'REFLECT & APPLY' section\n• A 'Prayer' closing section"}
              className="w-full bg-transparent px-4 py-3 text-xs font-mono text-[#c0b8a8] placeholder-[#3a3530] focus:outline-none resize-none leading-relaxed"
            />
          </div>
          <button
            onClick={handleTest}
            disabled={isTesting || !rawText.trim()}
            className="flex items-center gap-2 px-5 py-2.5 font-sans text-[11px] uppercase tracking-wider bg-[#c9a96e] text-[#0c0b09] font-semibold rounded hover:bg-[#d4b47a] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isTesting ? <Loader2 size={13} className="animate-spin" /> : <FlaskConical size={13} />}
            {isTesting ? 'Parsing...' : 'Run Parser'}
          </button>
        </div>

        {/* Output */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1e1c18] bg-[#0c0b09]">
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Parsed Output</p>
          </div>
          {!result ? (
            <div className="flex flex-col items-center justify-center h-64 text-center p-8 text-[#3a3530]">
              <FlaskConical size={28} className="mb-3 opacity-20" />
              <p className="font-sans text-sm">Awaiting test run</p>
            </div>
          ) : (
            <div className="p-5 space-y-5 overflow-y-auto max-h-[520px]">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-1">Title</p>
                  <p className="text-sm font-serif text-[#e0d8c8]">{result.title || '—'}</p>
                </div>
                <div>
                  <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-1">Scripture</p>
                  <p className="text-sm font-sans text-[#c9a96e]">{result.scripture || '—'}</p>
                </div>
              </div>

              <div>
                <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-2">
                  Reflection Questions ({result.reflectionQuestions?.length || 0})
                </p>
                {result.reflectionQuestions?.length > 0 ? (
                  <ol className="list-decimal list-inside space-y-1.5 font-serif text-[#c8c0b0] text-xs">
                    {result.reflectionQuestions.map((q: string, i: number) => (
                      <li key={i} className="leading-relaxed">{q}</li>
                    ))}
                  </ol>
                ) : <p className="text-[11px] font-sans text-[#3a3530] italic">None extracted.</p>}
              </div>

              <div>
                <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-2">Exposition Preview</p>
                <p className="text-xs font-serif text-[#9a9288] leading-relaxed line-clamp-6 whitespace-pre-wrap">
                  {result.content || '—'}
                </p>
              </div>

              <div>
                <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-2">Prayer</p>
                <p className="text-xs font-serif italic text-[#9a9288] leading-relaxed whitespace-pre-wrap">
                  {result.prayer || '—'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Logs View ────────────────────────────────────────────────────────────────

function LogsView({ logs }: { logs: CronLog[] }) {
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);

  const perPage = 20;
  const total = Math.ceil(logs.length / perPage);
  const paginated = logs.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="space-y-6">
      <PageHeader title="Sync Logs" description={`${logs.length} execution records total.`} />

      <div className="bg-[#111009] border border-[#1e1c18] rounded overflow-hidden">
        <div className="grid grid-cols-[90px_1fr_180px_130px] gap-4 px-5 py-3 bg-[#0c0b09] border-b border-[#1e1c18]">
          <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530]">Status</span>
          <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530]">Detail</span>
          <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530]">Timestamp</span>
          <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#3a3530] text-right">Synced</span>
        </div>

        <div className="divide-y divide-[#141210]">
          {paginated.length === 0 ? (
            <div className="px-5 py-10 text-center text-[#3a3530] text-sm font-sans italic">No logs yet.</div>
          ) : paginated.map((log) => {
            const hasError = log.status !== 'SUCCESS' && log.errorMessage;
            const isExpanded = expanded === log.id;
            return (
              <div key={log.id} className="flex flex-col">
                <div
                  className={`grid grid-cols-[90px_1fr_180px_130px] gap-4 px-5 py-3.5 items-center transition-colors ${hasError ? 'cursor-pointer hover:bg-[#1a1210]' : 'hover:bg-[#141210]'}`}
                  onClick={() => hasError && setExpanded(isExpanded ? null : log.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${log.status === 'SUCCESS' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                    <span className={`text-[10px] font-sans font-medium ${log.status === 'SUCCESS' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {log.status}
                    </span>
                  </div>
                  <span className="text-[11px] font-sans text-[#5a5550] truncate">
                    {log.status === 'SUCCESS' ? `${log.postsSynced} posts synced` : (log.errorMessage?.slice(0, 80) ?? 'Unknown error')}
                  </span>
                  <span className="text-[11px] font-sans text-[#4a4540]">
                    {isMounted ? new Date(log.triggeredAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—'}
                  </span>
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-[11px] font-sans text-[#4a4540] text-right">{log.postsSynced}</span>
                    {hasError && <ChevronDown size={11} className={`text-[#4a4540] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />}
                  </div>
                </div>
                {isExpanded && hasError && (
                  <div className="bg-[#0c0a09] border-t border-b border-[#1e1c18] px-5 py-4 font-mono text-[11px] text-red-400/80 leading-relaxed whitespace-pre-wrap break-words">
                    <p className="text-[9px] tracking-widest uppercase font-sans text-[#4a4540] mb-2">Error Detail</p>
                    {log.errorMessage}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {total > 1 && (
          <div className="flex items-center justify-between px-5 py-3 bg-[#0c0b09] border-t border-[#1e1c18]">
            <span className="text-[10px] font-sans text-[#3a3530]">
              {(page - 1) * perPage + 1}–{Math.min(page * perPage, logs.length)} of {logs.length}
            </span>
            <div className="flex gap-1.5">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-2.5 py-1 text-[10px] font-sans uppercase tracking-wider border border-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors">
                Prev
              </button>
              <button disabled={page === total} onClick={() => setPage(p => p + 1)}
                className="px-2.5 py-1 text-[10px] font-sans uppercase tracking-wider border border-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors">
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Settings View ────────────────────────────────────────────────────────────

function SettingsView({
  configuredWebhookUrl,
  configuredAnnouncementActive,
  configuredAnnouncementText,
  onToast,
}: {
  configuredWebhookUrl: string | null;
  configuredAnnouncementActive: boolean;
  configuredAnnouncementText: string;
  onToast: (m: string, t: 'success' | 'error' | 'info') => void;
}) {
  const router = useRouter();
  const [fbToken, setFbToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(configuredWebhookUrl || '');
  const [announcementText, setAnnouncementText] = useState(configuredAnnouncementText || '');
  const [announcementActive, setAnnouncementActive] = useState(configuredAnnouncementActive);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/update-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fbAccessToken: fbToken || undefined,
          discordWebhookUrl: webhookUrl || undefined,
          announcementText: announcementText !== configuredAnnouncementText ? announcementText : undefined,
          announcementActive: announcementActive !== configuredAnnouncementActive ? announcementActive : undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast('Settings saved.', 'success');
        setFbToken('');
        router.refresh();
      } else {
        onToast(data.error || 'Save failed.', 'error');
      }
    } catch {
      onToast('Network error.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="Settings" description="Manage API credentials, webhooks, and site announcements." />

      <form onSubmit={handleSave} className="space-y-5">
        {/* API & Webhooks */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-6 space-y-5">
          <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">API & Webhooks</p>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">
              Facebook Page Access Token
            </label>
            <p className="text-[10px] font-sans text-[#3a3530]">Paste a new token to override the current one stored in the database.</p>
            <input
              type="password"
              placeholder="Paste new token to update..."
              value={fbToken}
              onChange={e => setFbToken(e.target.value)}
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors"
            />
            <div className="flex gap-4 mt-2">
              <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1 text-[10px] font-sans text-[#c9a96e]/60 hover:text-[#c9a96e] transition-colors">
                <ExternalLink size={9} /> Graph Explorer
              </a>
              <a href="https://developers.facebook.com/tools/debug/accesstoken" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1 text-[10px] font-sans text-[#c9a96e]/60 hover:text-[#c9a96e] transition-colors">
                <ExternalLink size={9} /> Token Debugger
              </a>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">
              Discord Webhook URL
            </label>
            <p className="text-[10px] font-sans text-[#3a3530]">Receives alerts when the scraper pipeline fails.</p>
            <input
              type="url"
              placeholder="https://discord.com/api/webhooks/..."
              value={webhookUrl}
              onChange={e => setWebhookUrl(e.target.value)}
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors"
            />
          </div>
        </div>

        {/* Announcement Banner */}
        <div className="bg-[#111009] border border-[#1e1c18] rounded p-6 space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#4a4540]">Global Announcement</p>
            <label className="relative inline-flex items-center cursor-pointer gap-2">
              <input type="checkbox" className="sr-only peer" checked={announcementActive} onChange={e => setAnnouncementActive(e.target.checked)} />
              <div className="w-8 h-4 bg-[#2a2520] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#c9a96e] relative" />
              <span className="text-[10px] font-sans text-[#5a5550]">{announcementActive ? 'Visible' : 'Hidden'}</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-sans font-semibold tracking-widest uppercase text-[#6a6058]">Message</label>
            <p className="text-[10px] font-sans text-[#3a3530]">Shown as a dismissible banner to all site visitors.</p>
            <textarea
              rows={3}
              value={announcementText}
              onChange={e => setAnnouncementText(e.target.value)}
              placeholder="e.g. Sunday service this week is at 9am..."
              className="w-full bg-[#0c0b09] border border-[#1e1c18] rounded px-4 py-3 text-sm font-sans text-[#e0d8c8] placeholder-[#3a3530] focus:outline-none focus:border-[#c9a96e]/50 transition-colors resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 font-sans text-[12px] uppercase tracking-wider bg-[#c9a96e] text-[#0c0b09] font-bold rounded hover:bg-[#d4b47a] disabled:opacity-60 disabled:cursor-not-allowed transition-all">
            {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            {isSaving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Scheduled Publish Queue ──────────────────────────────────────────────────

function ScheduledView({ devotionals, onGoToContent }: {
  devotionals: Devotional[];
  onGoToContent: () => void;
}) {
  // Snapshot "now" once per mount. Reading Date.now() directly during render is
  // impure (unstable across re-renders); a lazy state initializer is stable.
  const [now] = useState(() => Date.now());
  const scheduled = devotionals
    .filter(d => d.publishAt && new Date(d.publishAt).getTime() > now)
    .sort((a, b) => new Date(a.publishAt!).getTime() - new Date(b.publishAt!).getTime());

  const fmt = (iso: string) => formatScheduleStamp(iso);
  const countdown = (iso: string) => formatCountdown(iso, now);

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-[#e8e0d0]">Scheduled Queue</h2>
        <p className="text-xs text-[#5a5550] mt-1">
          Devotionals with a future publish date. They stay hidden from the public site until their time arrives.
        </p>
      </div>

      {scheduled.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-[#1e1c18] rounded-lg">
          <CalendarClock size={28} className="text-[#3a3530] mb-3" />
          <p className="text-sm text-[#5a5550]">No scheduled devotionals.</p>
          <p className="text-[11px] text-[#3a3530] mt-1">
            Set a future <span className="text-[#c9a96e]">Publish At</span> date in the Content Manager to queue one.
          </p>
          <button
            onClick={onGoToContent}
            className="mt-4 text-[11px] font-medium text-[#c9a96e] hover:text-[#e8d5a5] flex items-center gap-1 transition-colors"
          >
            Go to Content Manager <ChevronRight size={12} />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {scheduled.map(d => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-[#1e1c18] bg-[#0c0b09] hover:border-[#2a2620] transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-serif text-[#e8e0d0] truncate">{d.title}</p>
                <p className="text-[11px] text-[#7a7066] mt-0.5">{d.scripture}</p>
              </div>
              <div className="flex flex-col items-end flex-shrink-0">
                <span className="flex items-center gap-1.5 text-[11px] font-sans font-medium text-amber-400/90">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500/70" />
                  {fmt(d.publishAt!)}
                </span>
                <span className="text-[10px] text-[#5a5550] mt-0.5">{countdown(d.publishAt!)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Push Analytics ───────────────────────────────────────────────────────────

function PushAnalyticsView({ campaigns }: { campaigns: PushCampaign[] }) {
  const totals = campaigns.reduce(
    (acc, c) => {
      acc.recipients += c.recipients;
      acc.delivered += c.delivered;
      acc.clicked += c.clicked;
      return acc;
    },
    { recipients: 0, delivered: 0, clicked: 0 }
  );

  const pct = (num: number, denom: number) => (denom > 0 ? Math.round((num / denom) * 100) : 0);

  const fmt = (iso: string) => formatShortDate(iso);

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-[#e8e0d0]">Push Analytics</h2>
        <p className="text-xs text-[#5a5550] mt-1">
          Delivery and engagement for the last {campaigns.length} notification {campaigns.length === 1 ? 'send' : 'sends'}.
          Delivered and clicked counts are reported by subscribers&apos; devices, so they trail the send.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3 mb-8">
        <div className="px-4 py-4 rounded-lg border border-[#1e1c18] bg-[#0c0b09]">
          <div className="flex items-center gap-2 text-[#7a7066]"><Bell size={13} /><span className="text-[10px] uppercase tracking-wider">Sent</span></div>
          <p className="text-2xl font-semibold text-[#e8e0d0] mt-2">{totals.recipients.toLocaleString()}</p>
        </div>
        <div className="px-4 py-4 rounded-lg border border-[#1e1c18] bg-[#0c0b09]">
          <div className="flex items-center gap-2 text-[#7a7066]"><Check size={13} /><span className="text-[10px] uppercase tracking-wider">Delivered</span></div>
          <p className="text-2xl font-semibold text-emerald-400 mt-2">{totals.delivered.toLocaleString()}</p>
          <p className="text-[10px] text-[#5a5550] mt-0.5">{pct(totals.delivered, totals.recipients)}% of sent</p>
        </div>
        <div className="px-4 py-4 rounded-lg border border-[#1e1c18] bg-[#0c0b09]">
          <div className="flex items-center gap-2 text-[#7a7066]"><Zap size={13} /><span className="text-[10px] uppercase tracking-wider">Clicked</span></div>
          <p className="text-2xl font-semibold text-[#c9a96e] mt-2">{totals.clicked.toLocaleString()}</p>
          <p className="text-[10px] text-[#5a5550] mt-0.5">{pct(totals.clicked, totals.delivered)}% CTR</p>
        </div>
      </div>

      {/* Campaign list */}
      {campaigns.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-[#1e1c18] rounded-lg">
          <BarChart3 size={28} className="text-[#3a3530] mb-3" />
          <p className="text-sm text-[#5a5550]">No notifications sent yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {campaigns.map(c => (
            <div key={c.id} className="px-4 py-3 rounded-lg border border-[#1e1c18] bg-[#0c0b09]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#e8e0d0] truncate">{c.title}</p>
                  <p className="text-[11px] text-[#7a7066] mt-0.5 truncate">{c.body}</p>
                </div>
                <span className="text-[10px] text-[#5a5550] flex-shrink-0 mt-0.5">{fmt(c.createdAt)}</span>
              </div>
              <div className="flex items-center gap-5 mt-2.5 text-[11px] font-sans">
                <span className="text-[#7a7066]"><span className="text-[#9a8f82] font-medium">{c.recipients}</span> sent</span>
                <span className="text-emerald-400/80"><span className="font-medium">{c.delivered}</span> delivered</span>
                <span className="text-[#c9a96e]"><span className="font-medium">{c.clicked}</span> clicked</span>
                <span className="text-[#5a5550] ml-auto">{pct(c.clicked, c.delivered)}% CTR</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Audio View ────────────────────────────────────────────────────────────────

function AudioView({ onToast }: { onToast: (message: string, type: 'success' | 'error' | 'info') => void }) {
  const [subTab, setSubTab] = useState<'voices' | 'storage' | 'logs'>('voices');
  return (
    <div className="space-y-6">
      <PageHeader title="Audio Narration Dashboard" description="Configure ElevenLabs TTS voices, manage public audio files in Cloudflare R2, and track generation history." />
      
      {/* Sub-tabs */}
      <div className="flex border-b border-[#1e1c18] text-xs font-sans font-semibold">
        <button
          onClick={() => setSubTab('voices')}
          className={`px-4 py-2.5 border-b-2 -mb-px transition-colors ${
            subTab === 'voices'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Voice Pool
        </button>
        <button
          onClick={() => setSubTab('storage')}
          className={`px-4 py-2.5 border-b-2 -mb-px transition-colors ${
            subTab === 'storage'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Storage Manager (R2)
        </button>
        <button
          onClick={() => setSubTab('logs')}
          className={`px-4 py-2.5 border-b-2 -mb-px transition-colors ${
            subTab === 'logs'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Generation History
        </button>
      </div>

      <div className="pt-2">
        {subTab === 'voices' && <VoicePoolManager onToast={onToast} />}
        {subTab === 'storage' && <AudioStorageManager onToast={onToast} />}
        {subTab === 'logs' && <AudioGenerationLogs />}
      </div>
    </div>
  );
}

// ─── Root Dashboard ───────────────────────────────────────────────────────────

export default function AdminClientDashboard({
  logs,
  devotionals: initialDevotionals,
  pushCampaigns,
  tokenCreatedAt,
  dbStatus,
  totalDevotionals,
  configuredWebhookUrl,
  configuredAnnouncementActive,
  configuredAnnouncementText,
}: AdminClientDashboardProps) {
  const router = useRouter();
  const [activeView, setActiveView] = useState<View>('overview');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [devotionals, setDevotionals] = useState<Devotional[]>(initialDevotionals);

  // Connection check states
  const [connections, setConnections] = useState<{
    r2: { connected: boolean; error: string; bucketName: string; totalSizeBytes: number; fileCount: number; usagePct: number };
    elevenlabs: { connected: boolean; error: string; characterCount: number; characterLimit: number; usagePct: number; tier: string };
  } | null>(null);
  const [isLoadingConnections, setIsLoadingConnections] = useState(true);

  const fetchConnections = useCallback(async () => {
    setIsLoadingConnections(true);
    try {
      const res = await fetch('/api/admin/audio/connection-status');
      const data = await res.json();
      if (res.ok) {
        setConnections(data);
      }
    } catch (err) {
      console.error('Failed to fetch connection statuses:', err);
    } finally {
      setIsLoadingConnections(false);
    }
  }, []);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  // Toast system
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  // Sync & Backfill actions
  const [isSyncing, setIsSyncing] = useState(false);
  const [isBackfilling, setIsBackfilling] = useState(false);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/scrape', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Sync completed.', 'success');
        router.refresh();
      } else {
        showToast(data.error || 'Sync failed. Check the logs.', 'error');
      }
    } catch {
      showToast('Network error during sync.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleBackfill = async () => {
    setIsBackfilling(true);
    try {
      const res = await fetch('/api/admin/backfill-scriptures', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Backfill complete.', 'success');
      } else {
        showToast(data.error || 'Backfill failed.', 'error');
      }
    } catch {
      showToast('Network error during backfill.', 'error');
    } finally {
      setIsBackfilling(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
      window.location.href = '/admin-login';
    } catch {
      showToast('Logout failed.', 'error');
    }
  };

  return (
    <div className="flex h-screen bg-[#0a0908] text-[#e8e0d0] overflow-hidden" style={{ fontFamily: "'Inter', 'system-ui', sans-serif" }}>
      {toast && <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />}

      {/* Mobile Sidebar Slide-Over Menu */}
      {isMobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          
          {/* Sidebar Drawer Container */}
          <div className="relative flex flex-col w-64 max-w-xs bg-[#0c0b09] border-r border-[#1e1c18] h-full z-50 animate-slide-right flex-shrink-0">
            {/* Mobile Header */}
            <div className="flex items-center justify-between border-b border-[#1e1c18] h-14 px-4">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-sm bg-[#c9a96e]/10 border border-[#c9a96e]/30 flex items-center justify-center flex-shrink-0">
                  <BookMarked size={11} className="text-[#c9a96e]" />
                </div>
                <span className="text-[11px] font-sans font-semibold tracking-widest uppercase text-[#c9a96e] truncate">Admin Menu</span>
              </div>
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="p-1 hover:bg-[#1e1c18] rounded text-[#5a5550] hover:text-white transition-colors cursor-pointer border-none bg-transparent"
              >
                <X size={15} />
              </button>
            </div>

            {/* Mobile Nav Links */}
            <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveView(item.id);
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-sm text-left transition-all duration-150 group border border-solid ${
                      isActive
                        ? 'bg-[#c9a96e]/10 text-[#c9a96e] border-[#c9a96e]/20'
                        : 'text-[#5a5550] hover:text-[#a09080] hover:bg-[#1a1815] border-transparent bg-transparent'
                    }`}
                  >
                    <span className={`flex-shrink-0 transition-colors ${isActive ? 'text-[#c9a96e]' : 'text-[#4a4540] group-hover:text-[#8a7f72]'}`}>
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-sans font-medium tracking-wide truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Mobile Footer / Logout */}
            <div className="border-t border-[#1e1c18] p-2">
              <button
                onClick={() => {
                  setIsMobileSidebarOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-sm text-[#5a5550] hover:text-red-400 hover:bg-red-900/10 transition-all duration-150 border-none bg-transparent"
              >
                <LogOut size={15} className="flex-shrink-0" />
                <span className="text-[11px] font-sans font-medium tracking-wide">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <Sidebar
        activeView={activeView}
        setView={setActiveView}
        onLogout={handleLogout}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      {/* Main content area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between h-14 px-4 sm:px-6 border-b border-[#1e1c18] bg-[#0c0b09] flex-shrink-0">
          <div className="flex items-center gap-2 text-[#5a5550] min-w-0">
            {/* Hamburger trigger */}
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded hover:bg-[#1e1c18] text-[#5a5550] hover:text-[#c9a96e] transition-colors cursor-pointer border-none bg-transparent"
              title="Open admin navigation menu"
            >
              <Menu size={16} />
            </button>
            <span className="text-[10px] font-sans uppercase tracking-widest hidden xs:inline">Admin</span>
            <ChevronRight size={11} className="hidden xs:inline" />
            <span className="text-[11px] font-sans text-[#9a8f82] capitalize truncate">{navItems.find(n => n.id === activeView)?.label}</span>
          </div>
          
          {/* Health connection statuses */}
          <div className="flex items-center gap-3 sm:gap-4 text-[10px] font-sans flex-shrink-0">
            <div className="flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${dbStatus === 'CONNECTED' ? 'bg-emerald-500 shadow-[0_0_5px_#10b981]' : 'bg-red-500'}`} />
              <span className="text-[#5a5550] hidden sm:inline">DB:</span>
              <span className="text-[#9a8f82] uppercase text-[9px] sm:text-[10px]">{dbStatus === 'CONNECTED' ? 'OK' : 'FAIL'}</span>
            </div>
            
            <div className="flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${isLoadingConnections ? 'bg-amber-500 animate-pulse' : connections?.r2.connected ? 'bg-emerald-500 shadow-[0_0_5px_#10b981]' : 'bg-red-500'}`} />
              <span className="text-[#5a5550] hidden sm:inline">R2:</span>
              <span className="text-[#9a8f82] uppercase text-[9px] sm:text-[10px]">{isLoadingConnections ? 'PEND' : connections?.r2.connected ? 'OK' : 'FAIL'}</span>
            </div>

            <div className="flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${isLoadingConnections ? 'bg-amber-500 animate-pulse' : connections?.elevenlabs.connected ? 'bg-emerald-500 shadow-[0_0_5px_#10b981]' : 'bg-red-500'}`} />
              <span className="text-[#5a5550] hidden sm:inline">TTS:</span>
              <span className="text-[#9a8f82] uppercase text-[9px] sm:text-[10px]">{isLoadingConnections ? 'PEND' : connections?.elevenlabs.connected ? 'OK' : 'FAIL'}</span>
            </div>
          </div>
        </div>

        {/* Page body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-8">
          {activeView === 'overview' && (
            <OverviewView
              logs={logs}
              devotionals={devotionals}
              tokenCreatedAt={tokenCreatedAt}
              dbStatus={dbStatus}
              totalDevotionals={totalDevotionals}
              onSync={handleSync}
              onBackfill={handleBackfill}
              isSyncing={isSyncing}
              isBackfilling={isBackfilling}
              connections={connections}
              isLoadingConnections={isLoadingConnections}
            />
          )}
          {activeView === 'cms' && (
            <CMSView
              devotionals={devotionals}
              setDevotionals={setDevotionals}
              onToast={showToast}
            />
          )}
          {activeView === 'scheduled' && (
            <ScheduledView
              devotionals={devotionals}
              onGoToContent={() => setActiveView('cms')}
            />
          )}
          {activeView === 'create' && (
            <CreateView
              onToast={showToast}
              onCreated={(dev) => setDevotionals(prev => [dev, ...prev])}
            />
          )}
          {activeView === 'tester' && (
            <ParserTesterView onToast={showToast} />
          )}
          {activeView === 'logs' && (
            <LogsView logs={logs} />
          )}
          {activeView === 'push' && (
            <PushAnalyticsView campaigns={pushCampaigns} />
          )}
          {activeView === 'audio' && (
            <AudioView onToast={showToast} />
          )}
          {activeView === 'settings' && (
            <SettingsView
              configuredWebhookUrl={configuredWebhookUrl}
              configuredAnnouncementActive={configuredAnnouncementActive}
              configuredAnnouncementText={configuredAnnouncementText}
              onToast={showToast}
            />
          )}
        </div>
      </main>
    </div>
  );
}
