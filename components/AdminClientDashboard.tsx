"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ManualFetchButton from '@/app/admin/ManualFetchButton';
import LogoutButton from '@/app/admin/LogoutButton';
import ExecutionHistory from '@/app/admin/ExecutionHistory';
import { 
  Key, 
  Bell, 
  Edit2, 
  Check, 
  X, 
  AlertTriangle, 
  ShieldAlert,
  Save, 
  BookOpen, 
  Activity,
  ArrowRight
} from 'lucide-react';

interface CronLog {
  id: string;
  status: string;
  triggeredAt: Date;
  postsSynced: number;
  errorMessage: string | null;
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
  scriptureVerses?: {
    id: string;
    translation: string;
    reference: string;
    verseText: string;
  }[];
}

interface AdminClientDashboardProps {
  logs: any[];
  devotionals: Devotional[];
  tokenCreatedAt: string | null;
  dbStatus: string;
  totalDevotionals: number;
  configuredWebhookUrl: string | null;
  configuredAnnouncementActive: boolean;
  configuredAnnouncementText: string;
}

export default function AdminClientDashboard({
  logs,
  devotionals: initialDevotionals,
  tokenCreatedAt,
  dbStatus,
  totalDevotionals,
  configuredWebhookUrl,
  configuredAnnouncementActive,
  configuredAnnouncementText
}: AdminClientDashboardProps) {
  const router = useRouter();
  const [devotionals, setDevotionals] = useState<Devotional[]>(initialDevotionals);
  const [isMounted, setIsMounted] = useState(false);

  // Form states for settings
  const [fbToken, setFbToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(configuredWebhookUrl || '');
  const [isSettingsSaving, setIsSettingsSaving] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  
  // Announcement states
  const [announcementText, setAnnouncementText] = useState(configuredAnnouncementText || '');
  const [announcementActive, setAnnouncementActive] = useState(configuredAnnouncementActive);

  // CMS Edit Modal states
  const [editingDevotional, setEditingDevotional] = useState<Devotional | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    scripture: '',
    verses: '',
    content: '',
    prayer: '',
    reflectionQuestions: '',
    createdTime: '',
    scriptureVersesRecord: {} as Record<string, string>
  });
  const [isCmsSaving, setIsCmsSaving] = useState(false);
  const [cmsError, setCmsError] = useState('');
  const [activeVerseTab, setActiveVerseTab] = useState('ESV');

  // Test Push Notification State
  const [isPushTesting, setIsPushTesting] = useState(false);
  const [pushTestResult, setPushTestResult] = useState<{success?: string, error?: string} | null>(null);

  // CMS Pagination state
  const [cmsPage, setCmsPage] = useState(1);
  const cmsPerPage = 10;
  
  const totalCmsPages = Math.ceil(devotionals.length / cmsPerPage);
  const paginatedDevotionals = devotionals.slice((cmsPage - 1) * cmsPerPage, cmsPage * cmsPerPage);

  const [tokenLife, setTokenLife] = useState<{ text: string; status: string }>({ text: 'Loading...', status: 'loading' });

  // Calculate Token Lifespan
  const getTokenLifeMessage = () => {
    if (!tokenCreatedAt) return { text: 'Using default .env token', status: 'default' };
    const createdDate = new Date(tokenCreatedAt);
    const expiryDate = new Date(createdDate.getTime() + 60 * 24 * 60 * 60 * 1000); // 60 days
    const diffTime = expiryDate.getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return { text: 'Token expired', status: 'expired' };
    if (diffDays <= 7) return { text: `Token expiring in ${diffDays} days`, status: 'warning' };
    return { text: `Token healthy (${diffDays} days left)`, status: 'healthy' };
  };

  useEffect(() => {
    setIsMounted(true);
    setTokenLife(getTokenLifeMessage());
  }, [tokenCreatedAt]);

  // Compute stats
  const lastLog = logs[0];
  const successCount = logs.filter(l => l.status === 'SUCCESS').length;
  const failCount = logs.filter(l => l.status !== 'SUCCESS').length;

  // Save Settings (FB Token & Webhook URL)
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSettingsSaving(true);
    setSettingsSuccess(false);
    setSettingsError('');

    try {
      const response = await fetch('/api/admin/update-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fbAccessToken: fbToken || undefined,
          discordWebhookUrl: webhookUrl || undefined,
          announcementText: announcementText !== configuredAnnouncementText ? announcementText : undefined,
          announcementActive: announcementActive !== configuredAnnouncementActive ? announcementActive : undefined
        }),
      });

      const data = await response.json();
      if (data.success) {
        setSettingsSuccess(true);
        setFbToken(''); // Clear token field for security
        router.refresh();
      } else {
        setSettingsError(data.error || 'Failed to update configurations');
      }
    } catch (err) {
      setSettingsError('Connection failed');
    } finally {
      setIsSettingsSaving(false);
    }
  };

  // Test Push Notification
  const handleTestPush = async () => {
    setIsPushTesting(true);
    setPushTestResult(null);
    try {
      const response = await fetch('/api/admin/test-push', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send test push');
      setPushTestResult({ success: `Successfully sent test notification to ${data.count} subscriber(s)!` });
    } catch (err: any) {
      setPushTestResult({ error: err.message });
    } finally {
      setIsPushTesting(false);
    }
  };

  // Open CMS edit modal
  const openEditModal = (dev: Devotional) => {
    setEditingDevotional(dev);
    
    // Convert array to dictionary for easy tab editing
    const versesDict: Record<string, string> = {};
    if (dev.scriptureVerses) {
      dev.scriptureVerses.forEach(sv => {
        versesDict[sv.translation] = sv.verseText;
      });
    }

    setEditForm({
      title: dev.title || '',
      scripture: dev.scripture || '',
      verses: dev.verses?.join('\n') || '',
      content: dev.content || '',
      prayer: dev.prayer || '',
      reflectionQuestions: dev.reflectionQuestions?.join('\n') || '',
      createdTime: new Date(dev.createdTime).toISOString().slice(0, 16),
      scriptureVersesRecord: versesDict
    });
    setCmsError('');
  };

  // Save edited Devotional
  const handleSaveDevotional = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevotional) return;

    setIsCmsSaving(true);
    setCmsError('');

    try {
      const response = await fetch('/api/admin/edit-devotional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingDevotional.id,
          ...editForm
        })
      });

      const data = await response.json();
      if (data.success) {
        // Update local state list
        setDevotionals(prev =>
          prev.map(d => (d.id === editingDevotional.id ? data.devotional : d))
        );
        setEditingDevotional(null);
        router.refresh();
      } else {
        setCmsError(data.error || 'Failed to save devotional modifications');
      }
    } catch (err) {
      setCmsError('Failed to establish connection to API');
    } finally {
      setIsCmsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] pb-24" style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")", backgroundRepeat: 'repeat', backgroundSize: '128px' }} />

      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e] to-transparent" />

      <div className="max-w-5xl mx-auto px-6 py-12 space-y-12">
        {/* Header */}
        <header className="space-y-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div className="space-y-2">
              <p className="text-[10px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">
                System Administration
              </p>
              <h1 className="text-4xl font-normal text-[#f0e8d8] leading-snug tracking-tight"
                style={{ fontFamily: "'Georgia', serif" }}>
                Operations Dashboard
              </h1>
              <div className="flex items-center gap-4 mt-2">
                <p className="text-sm text-[#6b6560] font-sans font-light">
                  Automation status, sync history, and system health.
                </p>
                <LogoutButton />
              </div>
            </div>
            <div className="flex-shrink-0 mt-1">
              <ManualFetchButton />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-[#2a2520]" />
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="opacity-40">
              <path d="M6 0v12M0 6h12" stroke="#c9a96e" strokeWidth="1.2"/>
            </svg>
            <div className="flex-1 h-px bg-[#2a2520]" />
          </div>
        </header>

        {/* Operational Status Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden group hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Database
            </p>
            <div className="flex items-center gap-2 mb-3">
              <span className={`text-xl font-normal tracking-wide ${dbStatus === 'CONNECTED' ? 'text-[#7dbf8e]' : 'text-[#c46b6b]'}`}
                style={{ fontFamily: "'Georgia', serif" }}>
                {dbStatus}
              </span>
              <span className={`w-2 h-2 rounded-full ${dbStatus === 'CONNECTED' ? 'bg-[#7dbf8e] shadow-[0_0_8px_#7dbf8e]' : 'bg-[#c46b6b]'}`} />
            </div>
            <p className="text-[11px] font-sans text-[#4a4540]">
              Neon PostgreSQL · {totalDevotionals.toLocaleString()} records
            </p>
          </div>

          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Last Sync
            </p>
            <div className="flex items-end gap-2 mb-3">
              <span className={`text-xl font-normal tracking-wide ${lastLog?.status === 'SUCCESS' ? 'text-[#7dbf8e]' : 'text-[#c46b6b]'}`}
                style={{ fontFamily: "'Georgia', serif" }}>
                {lastLog ? lastLog.status : 'NO RUNS'}
              </span>
            </div>
            <p className="text-[11px] font-sans text-[#4a4540]">
              {lastLog
                ? (isMounted 
                    ? new Date(lastLog.triggeredAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
                    : 'Loading...')
                : 'No syncs logged yet'}
            </p>
          </div>

          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 overflow-hidden hover:border-[#3a3530] transition-colors duration-300">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
            <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550] mb-4">
              Sync Summary (Last 10)
            </p>
            <div className="flex items-end gap-4 mb-3">
              <div>
                <span className="text-xl font-normal text-[#7dbf8e]"
                  style={{ fontFamily: "'Georgia', serif" }}>{successCount}</span>
                <span className="text-[10px] font-sans text-[#4a4540] ml-1">passed</span>
              </div>
              <div>
                <span className="text-xl font-normal text-[#c46b6b]"
                  style={{ fontFamily: "'Georgia', serif" }}>{failCount}</span>
                <span className="text-[10px] font-sans text-[#4a4540] ml-1">failed</span>
              </div>
            </div>
            {logs.length > 0 && (
              <div className="flex gap-0.5 mt-1">
                {logs.slice().reverse().map((log) => (
                  <div key={log.id}
                    className={`flex-1 h-1 rounded-sm ${log.status === 'SUCCESS' ? 'bg-[#7dbf8e]/60' : 'bg-[#c46b6b]/60'}`} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Configurations & Alerts */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Settings form */}
          <div className="lg:col-span-2 relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 space-y-6">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
            <div className="space-y-1">
              <h3 className="text-md font-sans text-[#f0e8d8] font-normal uppercase tracking-wider flex items-center gap-2">
                <Key size={16} className="text-[#c9a96e]" />
                API Credentials & Webhooks
              </h3>
              <p className="text-[11px] font-sans text-[#6b6560]">
                Override environment variables dynamically inside the database.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4 font-sans text-xs">
              <div className="space-y-1.5">
                <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[10px]">
                  Facebook Page Access Token
                </label>
                <input
                  type="password"
                  placeholder="Paste new Facebook Page Access Token..."
                  value={fbToken}
                  onChange={(e) => setFbToken(e.target.value)}
                  className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-4 py-2.5 text-[#f0e8d8] placeholder-[#4a4540] focus:outline-none focus:border-[#c9a96e]/60 transition-colors"
                />
                <div className="flex gap-4 mt-1.5 text-[10px] text-gray-500 font-sans">
                  <a
                    href="https://developers.facebook.com/tools/explorer/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#c9a96e]/70 hover:text-[#c9a96e] transition-colors underline"
                  >
                    Create New Token (Graph Explorer)
                  </a>
                  <span className="text-[#2a2520] select-none">|</span>
                  <a
                    href="https://developers.facebook.com/tools/debug/accesstoken"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#c9a96e]/70 hover:text-[#c9a96e] transition-colors underline"
                  >
                    Access Token Debugger (Extend Expiration)
                  </a>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[10px]">
                  Discord Monitoring Webhook URL
                </label>
                <input
                  type="url"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-4 py-2.5 text-[#f0e8d8] placeholder-[#4a4540] focus:outline-none focus:border-[#c9a96e]/60 transition-colors"
                />
              </div>

              {settingsError && (
                <p className="text-[#c46b6b] italic font-sans">{settingsError}</p>
              )}

              {settingsSuccess && (
                <p className="text-[#7dbf8e] font-sans flex items-center gap-1.5">
                  <Check size={14} /> System configuration updated successfully!
                </p>
              )}

              <button
                type="submit"
                disabled={isSettingsSaving}
                className="px-4 py-2 bg-transparent hover:bg-[#c9a96e]/10 border border-[#c9a96e]/30 text-[#c9a96e] rounded-sm transition-all duration-300 font-sans tracking-widest text-[10px] uppercase cursor-pointer"
              >
                {isSettingsSaving ? 'Saving configs...' : 'Save Settings'}
              </button>
            </form>
          </div>

          {/* Token monitor */}
          <div className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
            <div className="space-y-4">
              <h3 className="text-md font-sans text-[#f0e8d8] font-normal uppercase tracking-wider flex items-center gap-2">
                <Activity size={16} className="text-[#c9a96e]" />
                Token Health
              </h3>
              
              <div className="p-4 border border-[#2a2520] rounded-sm space-y-3 bg-[#0f0e0c]/40 font-sans text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#6b6560]">Status:</span>
                  <span className={`font-semibold px-2 py-0.5 rounded-sm uppercase tracking-wider text-[9px] ${
                    tokenLife.status === 'healthy' 
                      ? 'bg-[#7dbf8e]/10 text-[#7dbf8e]' 
                      : tokenLife.status === 'warning'
                        ? 'bg-yellow-500/10 text-yellow-500'
                        : 'bg-[#c46b6b]/10 text-[#c46b6b]'
                  }`}>
                    {tokenLife.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6b6560]">Lifecycle:</span>
                  <span className="text-[#f0e8d8] font-medium">{tokenLife.text}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6b6560]">Type:</span>
                  <span className="text-[#f0e8d8] font-medium">Long-Lived Page Token</span>
                </div>
              </div>
            </div>
            
            <div className="mt-4 pt-4 border-t border-[#2a2520] flex items-start gap-2.5 text-[11px] text-[#6b6560] font-sans">
              <Bell size={16} className="text-[#c9a96e] flex-shrink-0 mt-0.5" />
              <p>
                Discord webhooks send alerts for failed scraper jobs. Long-lived Meta access tokens must be renewed every 60 days.
              </p>
            </div>
          </div>
        </section>

        {/* Dedicated Announcement Section */}
        <section className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 space-y-6">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="space-y-1">
            <h3 className="text-md font-sans text-[#f0e8d8] font-normal uppercase tracking-wider flex items-center gap-2">
              <Bell size={16} className="text-[#c9a96e]" />
              Global Announcement Banner
            </h3>
            <p className="text-[11px] font-sans text-[#6b6560]">
              Broadcast a message to all users. They can dismiss it once read.
            </p>
          </div>

          <div className="bg-[#0f0e0c] border border-[#2a2520] rounded-sm p-5 space-y-4 font-sans text-xs">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
              <div className="flex-1 w-full space-y-2">
                <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[10px]">
                  Announcement Message
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Server maintenance scheduled for tonight..."
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  className="w-full bg-[#1a1815] border border-[#2a2520] rounded-sm px-4 py-2.5 text-[#f0e8d8] placeholder-[#4a4540] focus:outline-none focus:border-[#c9a96e]/60 transition-colors resize-none"
                />
              </div>
              
              <div className="flex items-center gap-4 mt-2 md:mt-6">
                <label className="relative inline-flex items-center cursor-pointer group">
                  <input 
                    type="checkbox" 
                    className="sr-only peer" 
                    checked={announcementActive}
                    onChange={(e) => setAnnouncementActive(e.target.checked)}
                  />
                  <div className="w-9 h-5 bg-[#2a2520] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#c9a96e]"></div>
                  <span className="ml-2 text-[10px] font-sans text-[#8a7f72] uppercase tracking-wider group-hover:text-[#c9a96e] transition-colors">
                    {announcementActive ? 'Visible' : 'Hidden'}
                  </span>
                </label>
                
                <button
                  onClick={handleSaveSettings}
                  disabled={isSettingsSaving}
                  className="px-4 py-2.5 bg-transparent hover:bg-[#c9a96e]/10 border border-[#c9a96e]/30 text-[#c9a96e] rounded-sm transition-all duration-300 font-sans tracking-widest text-[10px] uppercase cursor-pointer whitespace-nowrap"
                >
                  {isSettingsSaving ? 'Saving...' : 'Update Status'}
                </button>
              </div>
            </div>
            
            {settingsError && (
              <p className="text-[#c46b6b] italic font-sans">{settingsError}</p>
            )}
            {settingsSuccess && (
              <p className="text-[#7dbf8e] font-sans flex items-center gap-1.5">
                <Check size={14} /> Banner updated successfully!
              </p>
            )}
          </div>
        </section>

        {/* Push Notification Tools */}
        <section className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 space-y-6">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="space-y-1">
            <h3 className="text-md font-sans text-[#f0e8d8] font-normal uppercase tracking-wider flex items-center gap-2">
              <Bell size={16} className="text-[#c9a96e]" />
              Push Notifications
            </h3>
            <p className="text-[11px] font-sans text-[#6b6560]">
              Test your Web Push configuration by sending a sample notification to all active subscribers.
            </p>
          </div>

          <div className="bg-[#0f0e0c] border border-[#2a2520] rounded-sm p-5 space-y-4 font-sans text-xs">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <p className="text-[#8a7f72] leading-relaxed max-w-sm">
                Clicking the button below will instantly dispatch a test notification. 
                Ensure you are subscribed on this device to see it.
              </p>
              
              <button
                onClick={handleTestPush}
                disabled={isPushTesting}
                className="px-4 py-2.5 bg-[#c9a96e]/10 hover:bg-[#c9a96e]/20 border border-[#c9a96e]/30 text-[#c9a96e] rounded-sm transition-all duration-300 font-sans tracking-widest text-[10px] uppercase cursor-pointer whitespace-nowrap"
              >
                {isPushTesting ? 'Sending...' : 'Send Test Push'}
              </button>
            </div>
            
            {pushTestResult?.error && (
              <p className="text-[#c46b6b] italic font-sans mt-2">{pushTestResult.error}</p>
            )}
            {pushTestResult?.success && (
              <p className="text-[#7dbf8e] font-sans flex items-center gap-1.5 mt-2">
                <Check size={14} /> {pushTestResult.success}
              </p>
            )}
          </div>
        </section>

        {/* CMS Content Editor Panel */}
        <section className="relative bg-[#151310] border border-[#2a2520] rounded-sm p-6 space-y-6">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="space-y-1">
            <h3 className="text-md font-sans text-[#f0e8d8] font-normal uppercase tracking-wider flex items-center gap-2">
              <BookOpen size={16} className="text-[#c9a96e]" />
              CMS Content Editor
            </h3>
            <p className="text-[11px] font-sans text-[#6b6560]">
              View, edit, and correct parsed devotionals saved in your PostgreSQL database.
            </p>
          </div>

          <div className="border border-[#2a2520] rounded-sm overflow-hidden font-sans">
            <div className="grid grid-cols-[140px_1fr_100px] gap-4 px-5 py-3 bg-[#0f0e0c] border-b border-[#2a2520] text-[9px] tracking-[0.2em] uppercase text-[#4a4540]">
              <span>Date</span>
              <span>Devotional Title</span>
              <span className="text-right">Action</span>
            </div>

            <div className="divide-y divide-[#1e1c18] max-h-[400px] overflow-y-auto">
              {paginatedDevotionals.length === 0 ? (
                <div className="px-5 py-8 text-center text-gray-500 italic">
                  No devotionals stored in database yet.
                </div>
              ) : (
                paginatedDevotionals.map((dev) => {
                  const dateStr = new Date(dev.createdTime).toLocaleDateString('en-PH', {
                    month: 'short', day: '2-digit', year: 'numeric', timeZone: 'Asia/Manila'
                  });
                  return (
                    <div key={dev.id} className="grid grid-cols-[140px_1fr_100px] gap-4 px-5 py-3.5 items-center hover:bg-[#151310]/40 transition-colors">
                      <span className="text-xs text-[#5a5550]">{dateStr}</span>
                      <span className="text-sm font-serif text-[#f0e8d8] font-medium truncate pr-4">{dev.title}</span>
                      <div className="text-right">
                        <button
                          onClick={() => openEditModal(dev)}
                          className="px-2.5 py-1 text-[10px] border border-[#c9a96e]/20 hover:border-[#c9a96e]/60 text-[#c9a96e] rounded-sm transition-colors cursor-pointer flex items-center gap-1 ml-auto"
                        >
                          <Edit2 size={10} /> Edit
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            
            {/* CMS Pagination Controls */}
            {totalCmsPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 bg-[#0f0e0c] border-t border-[#2a2520]">
                <span className="text-[10px] font-sans text-[#5a5550]">
                  Showing {((cmsPage - 1) * cmsPerPage) + 1} to {Math.min(cmsPage * cmsPerPage, devotionals.length)} of {devotionals.length}
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={cmsPage === 1}
                    onClick={() => setCmsPage(p => Math.max(1, p - 1))}
                    className="px-3 py-1 text-[10px] uppercase tracking-wider font-sans border border-[#2a2520] hover:border-[#c9a96e]/50 text-[#8a7f72] hover:text-[#c9a96e] disabled:opacity-50 disabled:cursor-not-allowed rounded-sm transition-colors"
                  >
                    Prev
                  </button>
                  <button
                    disabled={cmsPage === totalCmsPages}
                    onClick={() => setCmsPage(p => Math.min(totalCmsPages, p + 1))}
                    className="px-3 py-1 text-[10px] uppercase tracking-wider font-sans border border-[#2a2520] hover:border-[#c9a96e]/50 text-[#8a7f72] hover:text-[#c9a96e] disabled:opacity-50 disabled:cursor-not-allowed rounded-sm transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Sync Execution History */}
        <section className="space-y-0">
          <div className="flex items-center gap-4 mb-0">
            <div>
              <p className="text-[9px] tracking-[0.25em] uppercase font-sans text-[#5a5550]">
                Execution History
              </p>
            </div>
            <div className="flex-1 h-px bg-[#2a2520]" />
          </div>
          <ExecutionHistory logs={logs} />
        </section>

        {/* Footer */}
        <footer className="pt-4 border-t border-[#1e1c18] flex items-center justify-between">
          <p className="text-[10px] tracking-[0.2em] uppercase font-sans text-[#2a2520]">
            Daily Devotional · Admin
          </p>
          <p className="text-[10px] font-sans text-[#2a2520]">
            {isMounted 
              ? new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
              : 'Loading...'}
          </p>
        </footer>
      </div>

      {/* ── CMS EDIT DEVOTIONAL MODAL ────────────────────────────────────── */}
      {editingDevotional && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs font-sans text-xs">
          <div className="relative w-full max-w-2xl max-h-[90vh] bg-[#151310] border border-[#2a2520] shadow-2xl flex flex-col rounded-sm overflow-hidden animate-fade-in">
            
            <header className="flex items-center justify-between px-6 py-4 border-b border-[#2a2520]">
              <div className="space-y-0.5">
                <p className="text-[8px] tracking-[0.25em] uppercase text-[#c9a96e]">CMS Content Override</p>
                <h3 className="text-md text-[#f0e8d8] font-normal uppercase tracking-wider">Modify Devotional Card</h3>
              </div>
              <button
                onClick={() => setEditingDevotional(null)}
                className="p-1 hover:bg-[#c9a96e]/10 text-gray-500 rounded-sm transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </header>

            <form onSubmit={handleSaveDevotional} className="flex-1 overflow-y-auto p-6 space-y-4">
              {cmsError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-[#c46b6b] rounded-sm italic">
                  {cmsError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">Title</label>
                  <input
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">Devotional Date</label>
                  <input
                    type="datetime-local"
                    value={editForm.createdTime}
                    onChange={(e) => setEditForm({ ...editForm, createdTime: e.target.value })}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">Scripture Citation</label>
                  <input
                    type="text"
                    value={editForm.scripture}
                    onChange={(e) => setEditForm({ ...editForm, scripture: e.target.value })}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60"
                    required
                  />
                </div>

                <div className="space-y-1.5 col-span-1 md:col-span-2">
                  <div className="flex items-center justify-between border-b border-[#2a2520] pb-2">
                    <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">
                      Bible Verses Database
                    </label>
                    <div className="flex gap-2">
                      {['ESV', 'NIV', 'NLT'].map((translation) => (
                        <button
                          key={translation}
                          type="button"
                          onClick={() => setActiveVerseTab(translation)}
                          className={`text-[9px] px-2 py-1 rounded-sm uppercase tracking-widest transition-colors ${
                            activeVerseTab === translation
                              ? 'bg-[#c9a96e] text-[#141310] font-bold'
                              : 'text-[#8a7f72] hover:text-[#c9a96e] bg-[#2a2520]/50'
                          }`}
                        >
                          {translation}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={6}
                    value={editForm.scriptureVersesRecord[activeVerseTab] || ''}
                    onChange={(e) => 
                      setEditForm(prev => ({
                        ...prev,
                        scriptureVersesRecord: {
                          ...prev.scriptureVersesRecord,
                          [activeVerseTab]: e.target.value
                        }
                      }))
                    }
                    placeholder={`Enter ${activeVerseTab} verses here...`}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60 font-serif text-sm leading-relaxed"
                  />
                  <p className="text-[9px] text-gray-600 font-sans italic">Note: The "Legacy Verses" field has been hidden in favor of this multi-translation editor.</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">Exposition Content</label>
                <textarea
                  rows={8}
                  value={editForm.content}
                  onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                  className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60 font-serif text-sm leading-relaxed"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 md:col-span-2">
                  <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">
                    Reflection Questions (one question per line)
                  </label>
                  <textarea
                    rows={4}
                    value={editForm.reflectionQuestions}
                    onChange={(e) => setEditForm({ ...editForm, reflectionQuestions: e.target.value })}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60 font-serif text-sm leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5 col-span-1 md:col-span-2">
                  <label className="block text-[#8a7f72] font-semibold tracking-wider uppercase text-[9px]">Daily Prayer</label>
                  <textarea
                    rows={4}
                    value={editForm.prayer}
                    onChange={(e) => setEditForm({ ...editForm, prayer: e.target.value })}
                    className="w-full bg-[#0f0e0c] border border-[#2a2520] rounded-sm px-3.5 py-2 text-[#f0e8d8] focus:outline-none focus:border-[#c9a96e]/60 italic font-serif text-sm"
                    required
                  />
                </div>
              </div>

              <footer className="pt-4 border-t border-[#2a2520] flex justify-end gap-3 bg-transparent">
                <button
                  type="button"
                  onClick={() => setEditingDevotional(null)}
                  className="px-4 py-2 border border-[#2a2520] text-gray-500 hover:text-gray-300 rounded-sm cursor-pointer hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCmsSaving}
                  className="px-4 py-2 bg-transparent hover:bg-[#c9a96e]/10 border border-[#c9a96e]/30 text-[#c9a96e] rounded-sm transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Save size={13} /> {isCmsSaving ? 'Saving edits...' : 'Save Modifications'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
