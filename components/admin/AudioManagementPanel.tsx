"use client";

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Trash2, Edit3, Save, Loader2, Volume2, Sparkles, Check, AlertCircle } from 'lucide-react';

interface AudioSection {
  section: string;
  sectionIndex: number;
  scriptText: string;
  characters: number;
  isOverridden: boolean;
  status?: string;
  audioDuration?: number;
  audioUrl?: string;
  errorMessage?: string | null;
}

interface AudioManagementPanelProps {
  devotionalId: string;
  title: string;
  onToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  onStatusChange?: () => void;
}

type Tab = 'script' | 'generate' | 'files';

export default function AudioManagementPanel({
  devotionalId,
  title,
  onToast,
  onStatusChange,
}: AudioManagementPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>('script');
  const [sections, setSections] = useState<AudioSection[]>([]);
  const [voiceId, setVoiceId] = useState('');
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  
  // Voices dropdown pool
  const [voices, setVoices] = useState<{ id: string; voiceId: string; name: string }[]>([]);

  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingScript, setIsSavingScript] = useState(false);
  
  // Editor state
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  // Playing preview state
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetchInitialData();
    fetchVoices();
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, [devotionalId]);

  async function fetchInitialData() {
    setIsLoading(true);
    try {
      // 1. Get scripts (Tab A)
      const scriptRes = await fetch(`/api/admin/audio/script/${devotionalId}`);
      const scriptData = await scriptRes.json();
      
      // 2. Get status (Tab B/C)
      const statusRes = await fetch(`/api/admin/audio/status/${devotionalId}`);
      const statusData = await statusRes.json();

      if (scriptRes.ok && statusRes.ok) {
        setAudioStatus(statusData.audioStatus);
        setVoiceId(statusData.voiceId || '');

        // Merge script text with status info
        const statusMap = new Map<string, any>(statusData.sections.map((s: any) => [s.section, s]));
        const merged: AudioSection[] = scriptData.sections.map((s: any) => {
          const statusInfo = statusMap.get(s.section);
          return {
            ...s,
            status: statusInfo?.status || 'PENDING',
            audioDuration: statusInfo?.audioDuration || 0,
            audioUrl: statusInfo?.audioUrl || '',
            errorMessage: statusInfo?.errorMessage || null,
          };
        });

        setSections(merged);
      } else {
        onToast(scriptData.error || 'Failed to load audio details', 'error');
      }
    } catch {
      onToast('Network error loading audio configuration', 'error');
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchVoices() {
    try {
      const res = await fetch('/api/admin/audio/voices?includeInactive=false');
      const data = await res.json();
      if (res.ok) {
        setVoices(data.voices || []);
      }
    } catch {}
  }

  // Play preview handler
  const handlePlayPreview = (url: string) => {
    if (playingUrl === url && audioEl) {
      audioEl.pause();
      setPlayingUrl(null);
      return;
    }

    if (audioEl) {
      audioEl.pause();
    }

    const audio = new Audio(url);
    audio.addEventListener('ended', () => {
      setPlayingUrl(null);
    });
    audio.play().catch((err) => {
      console.error('Audio preview playback failed:', err);
      setPlayingUrl(null);
    });
    setAudioEl(audio);
    setPlayingUrl(url);
  };

  // Editor Actions
  const handleEditStart = (sec: AudioSection) => {
    setEditingSection(sec.section);
    setEditText(sec.scriptText);
  };

  const handleSaveScript = async (section: string) => {
    setIsSavingScript(true);
    try {
      const res = await fetch(`/api/admin/audio/script/${devotionalId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overrides: { [section]: editText },
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast(`Saved script override for ${section}.`, 'success');
        setEditingSection(null);
        fetchInitialData();
      } else {
        onToast(data.error || 'Failed to save override', 'error');
      }
    } catch {
      onToast('Network error saving script override', 'error');
    } finally {
      setIsSavingScript(false);
    }
  };

  const handleResetScript = async (section: string) => {
    if (!confirm(`Reset ${section} script back to auto-generated text? Your custom overrides will be lost.`)) {
      return;
    }
    
    setIsSavingScript(true);
    try {
      const res = await fetch(`/api/admin/audio/script/${devotionalId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overrides: { [section]: '' }, // empty string removes override
        }),
      });

      if (res.ok) {
        onToast(`Reset script for ${section}.`, 'success');
        fetchInitialData();
      }
    } catch {
      onToast('Network error resetting script', 'error');
    } finally {
      setIsSavingScript(false);
    }
  };

  // Generation Actions
  const handleGenerateAll = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch('/api/admin/audio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          devotionalId,
          voiceId: voiceId || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast('Audio generation triggered. Running in background.', 'info');
        setAudioStatus('GENERATING');
        
        // Start polling status
        pollStatus();
      } else {
        onToast(data.error || 'Failed to trigger generation', 'error');
        setIsGenerating(false);
      }
    } catch {
      onToast('Network error triggering audio generation', 'error');
      setIsGenerating(false);
    }
  };

  const handleRegenerateSection = async (section: string) => {
    onToast(`Re-generating section ${section}...`, 'info');
    try {
      const res = await fetch('/api/admin/audio/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          devotionalId,
          section,
          voiceId: voiceId || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast(`Regeneration triggered for ${section}.`, 'success');
        pollStatus();
      } else {
        onToast(data.error || 'Regeneration failed', 'error');
      }
    } catch {
      onToast('Network error triggering regeneration', 'error');
    }
  };

  const handleDeleteAllAudio = async () => {
    if (!confirm('Are you sure you want to delete ALL generated audio files for this devotional? This deletes the MP3s from R2 storage and resets the status.')) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/audio/files?devotionalId=${devotionalId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        onToast('Deleted all audio files for this devotional.', 'success');
        if (onStatusChange) onStatusChange();
        fetchInitialData();
      }
    } catch {
      onToast('Network error deleting files', 'error');
    }
  };

  const handleDeleteSectionAudio = async (section: string) => {
    if (!confirm(`Delete audio file for section "${section}"?`)) {
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/audio/files?devotionalId=${devotionalId}&section=${section}`,
        { method: 'DELETE' }
      );

      if (res.ok) {
        onToast(`Deleted audio file for section ${section}.`, 'success');
        fetchInitialData();
      }
    } catch {
      onToast('Network error deleting file', 'error');
    }
  };

  // Status Polling Loop
  const pollStatus = () => {
    let attempts = 0;
    const maxAttempts = 15; // poll for 45s (3s intervals)
    
    const interval = setInterval(async () => {
      attempts++;
      try {
        const res = await fetch(`/api/admin/audio/status/${devotionalId}`);
        const data = await res.json();
        
        if (res.ok) {
          // Update status in view
          setAudioStatus(data.audioStatus);
          
          setSections((prev) =>
            prev.map((s) => {
              const matching = data.sections.find((ds: any) => ds.section === s.section);
              return matching
                ? {
                    ...s,
                    status: matching.status,
                    audioDuration: matching.audioDuration,
                    audioUrl: matching.audioUrl,
                    errorMessage: matching.errorMessage,
                  }
                : s;
            })
          );

          if (data.audioStatus !== 'GENERATING' || attempts >= maxAttempts) {
            clearInterval(interval);
            setIsGenerating(false);
            if (onStatusChange) onStatusChange();
            if (data.audioStatus === 'READY') {
              onToast('Audio generation completed successfully.', 'success');
            } else if (data.audioStatus === 'FAILED') {
              onToast('Some audio sections failed to generate.', 'error');
            }
          }
        }
      } catch {
        clearInterval(interval);
        setIsGenerating(false);
      }
    }, 3000);
  };

  const formatDuration = (sec?: number) => {
    if (!sec) return '—';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-[#0e0d0a] border border-[#2a251b] rounded p-6 space-y-6 mt-2 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
      
      {/* Title block */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-serif text-[#f0e8d8] font-normal flex items-center gap-2">
            <Volume2 size={14} className="text-[#c9a96e]" />
            Audio Narration Panel — &ldquo;{title}&rdquo;
          </h4>
          <p className="text-[10px] text-[#5a5550] font-sans mt-0.5">
            Devotional ID: <span className="font-mono">{devotionalId}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Voice Selector */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#5a5550] font-sans text-[10px] uppercase">Voice:</span>
            <select
              value={voiceId}
              onChange={(e) => setVoiceId(e.target.value)}
              disabled={isGenerating}
              className="bg-black/60 border border-[#2a251b] rounded px-2.5 py-1 text-xs text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50 disabled:opacity-50"
            >
              <option value="">Random voice from pool</option>
              {voices.map((v) => (
                <option key={v.voiceId} value={v.voiceId}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          {/* Trigger All */}
          <button
            onClick={handleGenerateAll}
            disabled={isGenerating}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider bg-[#c9a96e] hover:bg-[#b0925c] text-black disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
          >
            {isGenerating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
            {audioStatus === 'READY' ? 'Regenerate All' : 'Generate All'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#2a251b] text-[11px] font-sans font-medium">
        <button
          onClick={() => setActiveTab('script')}
          className={`px-4 py-2 border-b-2 -mb-px transition-colors ${
            activeTab === 'script'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Tab A: Script Editor
        </button>
        <button
          onClick={() => setActiveTab('generate')}
          className={`px-4 py-2 border-b-2 -mb-px transition-colors ${
            activeTab === 'generate'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Tab B: Generation & Playback
        </button>
        <button
          onClick={() => setActiveTab('files')}
          className={`px-4 py-2 border-b-2 -mb-px transition-colors ${
            activeTab === 'files'
              ? 'border-[#c9a96e] text-[#c9a96e]'
              : 'border-transparent text-[#5a5550] hover:text-[#a09080]'
          }`}
        >
          Tab C: Files & Storage
        </button>
      </div>

      {/* Content area */}
      {isLoading ? (
        <div className="flex items-center justify-center py-10 text-[#5a5550]">
          <Loader2 className="animate-spin text-[#c9a96e] mr-2" size={16} />
          <span className="text-xs font-sans">Loading panel...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {/* TAB A: SCRIPT EDITOR */}
          {activeTab === 'script' && (
            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
              {sections.map((sec) => {
                const isEditing = editingSection === sec.section;
                return (
                  <div
                    key={sec.section}
                    className="border border-[#1e1c18] rounded bg-black/20 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono bg-[#1c1a14] px-1.5 py-0.5 rounded text-[#8a7f72] border border-[#2c261e]/50">
                          {sec.section}
                        </span>
                        {sec.isOverridden && (
                          <span className="text-[9px] font-sans bg-amber-950/20 text-amber-500 border border-amber-900/10 px-1 rounded">
                            Modified
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-[#4a4540] font-sans">
                        {sec.characters} characters
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={4}
                          className="w-full bg-black/60 border border-[#c9a96e]/30 rounded p-2.5 text-xs text-[#e8e0d0] font-sans focus:outline-none focus:border-[#c9a96e]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingSection(null)}
                            className="px-2.5 py-1 text-[10px] font-sans uppercase border border-[#2a251b] text-[#8a7f72] hover:text-[#e8e0d0] rounded transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveScript(sec.section)}
                            disabled={isSavingScript}
                            className="flex items-center gap-1 px-3 py-1 text-[10px] font-sans uppercase bg-[#c9a96e] text-black font-semibold rounded disabled:opacity-50 transition-colors"
                          >
                            {isSavingScript && <Loader2 size={9} className="animate-spin" />}
                            Save Edits
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs text-[#9a8f82] font-sans leading-relaxed whitespace-pre-wrap">
                          {sec.scriptText}
                        </p>
                        <div className="flex justify-end items-center gap-2 pt-1 border-t border-[#1e1c18]/40">
                          {sec.isOverridden && (
                            <button
                              onClick={() => handleResetScript(sec.section)}
                              disabled={isSavingScript}
                              className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-sans uppercase text-[#5a5550] hover:text-red-400 transition-colors"
                            >
                              <RotateCcw size={10} /> Reset
                            </button>
                          )}
                          <button
                            onClick={() => handleEditStart(sec)}
                            className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-sans uppercase text-[#5a5550] hover:text-[#c9a96e] transition-colors"
                          >
                            <Edit3 size={10} /> Edit Script
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB B: GENERATION & PLAYBACK */}
          {activeTab === 'generate' && (
            <div className="space-y-3">
              <div className="border border-[#1e1c18] rounded overflow-hidden">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className="bg-[#111009] border-b border-[#1e1c18] text-[#5a5550] uppercase tracking-wider text-[9px]">
                      <th className="py-2.5 px-4 font-semibold">Section</th>
                      <th className="py-2.5 px-4 font-semibold text-center">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-center">Duration</th>
                      <th className="py-2.5 px-4 font-semibold text-center">Listen</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e1c18] text-[#9a8f82]">
                    {sections.map((sec) => (
                      <tr key={sec.section} className="hover:bg-black/10">
                        <td className="py-3 px-4 font-mono font-semibold text-[#f0e8d8] text-[11px]">
                          {sec.section}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] ${
                              sec.status === 'READY'
                                ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/30'
                                : sec.status === 'GENERATING'
                                ? 'bg-amber-950/20 text-amber-500 border border-amber-900/10 animate-pulse'
                                : sec.status === 'FAILED'
                                ? 'bg-red-950/40 text-red-400 border border-red-900/30'
                                : 'bg-black/40 border border-[#1e1c18] text-[#4a4540]'
                            }`}
                          >
                            {sec.status === 'READY' && <Check size={10} />}
                            {sec.status === 'GENERATING' && <Loader2 size={10} className="animate-spin" />}
                            {sec.status === 'FAILED' && <AlertCircle size={10} />}
                            {sec.status || 'PENDING'}
                          </span>
                          {sec.status === 'FAILED' && sec.errorMessage && (
                            <div className="text-[9px] text-red-500/80 font-sans mt-0.5 leading-normal max-w-xs text-left mx-auto">
                              {sec.errorMessage}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {formatDuration(sec.audioDuration)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {sec.audioUrl ? (
                            <button
                              onClick={() => handlePlayPreview(sec.audioUrl!)}
                              className={`p-1.5 rounded-full hover:bg-[#c9a96e]/10 hover:text-[#c9a96e] transition-all duration-200 ${
                                playingUrl === sec.audioUrl ? 'text-[#c9a96e]' : 'text-[#5a5550]'
                              }`}
                            >
                              {playingUrl === sec.audioUrl ? <Pause size={12} /> : <Play size={12} />}
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#3a3530]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleRegenerateSection(sec.section)}
                            disabled={isGenerating}
                            className="text-[9px] uppercase tracking-wider font-sans border border-[#2a251b] px-2 py-1 text-[#5a5550] hover:text-[#c9a96e] hover:border-[#c9a96e]/20 disabled:opacity-30 rounded transition-colors"
                          >
                            Re-generate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB C: FILES & STORAGE */}
          {activeTab === 'files' && (
            <div className="space-y-4">
              <div className="border border-[#1e1c18] rounded overflow-hidden">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className="bg-[#111009] border-b border-[#1e1c18] text-[#5a5550] uppercase tracking-wider text-[9px]">
                      <th className="py-2.5 px-4 font-semibold">Section</th>
                      <th className="py-2.5 px-4 font-semibold">Cloud Storage Path / Public R2 URL</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e1c18] text-[#9a8f82]">
                    {sections.map(
                      (sec) =>
                        sec.audioUrl && (
                          <tr key={sec.section} className="hover:bg-black/10">
                            <td className="py-3 px-4 font-mono font-semibold text-[#f0e8d8] text-[11px]">
                              {sec.section}
                            </td>
                            <td className="py-3 px-4 font-mono text-[10px] opacity-60 truncate max-w-md">
                              <a
                                href={sec.audioUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-[#c9a96e] hover:underline"
                              >
                                {sec.audioUrl}
                              </a>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleDeleteSectionAudio(sec.section)}
                                className="p-1 hover:text-red-400 text-[#4a4540] transition-colors"
                                title="Delete audio file"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        )
                    )}
                    {sections.filter((s) => s.audioUrl).length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-[#5a5550] font-sans">
                          No audio files stored in R2 for this devotional yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {sections.filter((s) => s.audioUrl).length > 0 && (
                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleDeleteAllAudio}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-sans uppercase tracking-wider bg-red-950/20 border border-red-900/30 text-red-400 hover:bg-red-900/20 rounded transition-colors"
                  >
                    <Trash2 size={11} />
                    Delete All Devotional Audio Files
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
