"use client";

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Check, X, AlertCircle, Loader2, Volume2, Edit2 } from 'lucide-react';

interface Voice {
  id: string;
  voiceId: string;
  name: string;
  gender: string | null;
  style: string | null;
  isActive: boolean;
  outroAudioUrl: string | null;
  outroDuration: number | null;
}

interface VoicePoolManagerProps {
  onToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export default function VoicePoolManager({ onToast }: VoicePoolManagerProps) {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newVoiceId, setNewVoiceId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState('female');
  const [newStyle, setNewStyle] = useState('warm');

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editStyle, setEditStyle] = useState('');

  // Voice pool testing / previewing state
  const [testingId, setTestingId] = useState<string | null>(null);

  const fetchVoices = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/audio/voices');
      const data = await res.json();
      if (res.ok) {
        setVoices(data.voices || []);
      } else {
        onToast(data.error || 'Failed to load voice pool', 'error');
      }
    } catch {
      onToast('Network error loading voices', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVoices();
  }, []);

  const handleAddVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoiceId.trim() || !newName.trim()) {
      onToast('Voice ID and Name are required', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/audio/voices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: newVoiceId.trim(),
          name: newName.trim(),
          gender: newGender,
          style: newStyle,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onToast(`Added voice "${newName}" successfully.`, 'success');
        setVoices((prev) => [...prev, data.voice]);
        setNewVoiceId('');
        setNewName('');
        setShowAddForm(false);
      } else {
        onToast(data.error || 'Failed to add voice', 'error');
      }
    } catch {
      onToast('Network error adding voice', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (voice: Voice) => {
    try {
      const res = await fetch(`/api/admin/audio/voices/${voice.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !voice.isActive }),
      });

      const data = await res.json();
      if (res.ok) {
        setVoices((prev) =>
          prev.map((v) => (v.id === voice.id ? { ...v, isActive: !v.isActive } : v))
        );
        onToast(
          `Voice "${voice.name}" is now ${!voice.isActive ? 'active' : 'inactive'}.`,
          'success'
        );
      } else {
        onToast(data.error || 'Failed to update voice', 'error');
      }
    } catch {
      onToast('Network error updating voice', 'error');
    }
  };

  const handleEditClick = (voice: Voice) => {
    setEditingId(voice.id);
    setEditName(voice.name);
    setEditGender(voice.gender || 'female');
    setEditStyle(voice.style || 'warm');
  };

  const handleSaveEdit = async (voiceId: string) => {
    if (!editName.trim()) {
      onToast('Name is required', 'error');
      return;
    }

    try {
      const res = await fetch(`/api/admin/audio/voices/${voiceId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          gender: editGender,
          style: editStyle,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setVoices((prev) =>
          prev.map((v) =>
            v.id === voiceId
              ? { ...v, name: editName.trim(), gender: editGender, style: editStyle }
              : v
          )
        );
        setEditingId(null);
        onToast('Voice updated successfully.', 'success');
      } else {
        onToast(data.error || 'Failed to update voice', 'error');
      }
    } catch {
      onToast('Network error updating voice', 'error');
    }
  };

  const handleDeleteVoice = async (voice: Voice) => {
    if (!confirm(`Are you sure you want to remove "${voice.name}" from the pool? Existing audio created with this voice will remain, but it won't be used for future generations.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/audio/voices/${voice.id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setVoices((prev) => prev.filter((v) => v.id !== voice.id));
        onToast(`Removed voice "${voice.name}" from the pool.`, 'success');
      } else {
        const data = await res.json();
        onToast(data.error || 'Failed to delete voice', 'error');
      }
    } catch {
      onToast('Network error deleting voice', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Voices</h2>
          <p className="text-[13px] text-ink-2 mt-0.5">
            Manage ElevenLabs voices used for random audio generation.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-rule-2 bg-surface px-3 text-[13px] font-medium text-ink hover:bg-white hover:border-[#bfb3a1] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {showAddForm ? <X size={12} /> : <Plus size={12} />}
          {showAddForm ? 'Cancel' : 'Add voice'}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddVoice}
          className="bg-surface border border-rule rounded p-5 space-y-4 max-w-xl animate-in"
        >
          <h2 className="text-[16px] font-semibold text-ink">
            Add ElevenLabs Voice
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] text-ink-2">
                ElevenLabs Voice ID
              </label>
              <input
                type="text"
                value={newVoiceId}
                onChange={(e) => setNewVoiceId(e.target.value)}
                placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                className="w-full bg-white border border-rule rounded px-3 py-2 text-sm text-ink focus-visible:outline-none focus:border-gold-ink placeholder-[#6f6458]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] text-ink-2">
                Display name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Rachel"
                className="w-full bg-white border border-rule rounded px-3 py-2 text-sm text-ink focus-visible:outline-none focus:border-gold-ink placeholder-[#6f6458]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] text-ink-2">
                Gender
              </label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value)}
                className="w-full bg-white border border-rule rounded px-3 py-2 text-sm text-ink focus-visible:outline-none focus:border-gold-ink"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] text-ink-2">
                Style / Description
              </label>
              <input
                type="text"
                value={newStyle}
                onChange={(e) => setNewStyle(e.target.value)}
                placeholder="e.g. warm, calm, narrator"
                className="w-full bg-white border border-rule rounded px-3 py-2 text-sm text-ink focus-visible:outline-none focus:border-gold-ink placeholder-[#6f6458]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 text-[13px] bg-ink hover:bg-[#3d362e] text-[#fbf8f2] font-semibold disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
            >
              {isSaving ? (
                <>
                  <Loader2 size={12} className="animate-spin" /> Validating & Saving...
                </>
              ) : (
                'Add to Pool'
              )}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-12 text-ink-2">
          <Loader2 className="animate-spin text-gold-ink mb-3" size={24} />
          <span className="text-[13px]">Loading voice pool...</span>
        </div>
      ) : voices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-rule rounded bg-surface text-ink-2 text-center">
          <Volume2 size={24} className="mb-2 opacity-40 text-gold-ink" />
          <p className="text-[15px] font-medium text-ink">No voices yet</p>
          <p className="text-[13px] max-w-xs mt-1">
            Add at least one active voice ID from ElevenLabs to enable devotional narration generation.
          </p>
        </div>
      ) : (
        <div className="border border-rule rounded overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-surface border-b border-rule text-ink-2 text-[13px]">
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">ElevenLabs voice ID</th>
                <th className="py-3 px-4 font-semibold">Gender</th>
                <th className="py-3 px-4 font-semibold">Style</th>
                <th className="py-3 px-4 font-semibold text-center">OUTRO Cache</th>
                <th className="py-3 px-4 font-semibold text-center">Active</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule text-ink">
              {voices.map((voice) => {
                const isEditing = editingId === voice.id;
                return (
                  <tr
                    key={voice.id}
                    className={`hover:bg-surface transition-colors ${
                      !voice.isActive ? 'bg-paper' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 text-[14px] font-medium text-ink">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="bg-white border border-rule-2 rounded px-2 py-1 text-[13px] text-ink focus-visible:outline-none focus:border-gold-ink"
                        />
                      ) : (
                        voice.name
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[13px] text-ink-2">
                      {voice.voiceId}
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      {isEditing ? (
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value)}
                          className="bg-white border border-rule-2 rounded px-1.5 py-1 text-[13px] text-ink focus-visible:outline-none focus:border-gold-ink"
                        >
                          <option value="female">Female</option>
                          <option value="male">Male</option>
                        </select>
                      ) : (
                        voice.gender || '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editStyle}
                          onChange={(e) => setEditStyle(e.target.value)}
                          className="bg-white border border-rule-2 rounded px-2 py-1 text-[13px] text-ink focus-visible:outline-none focus:border-gold-ink"
                        />
                      ) : (
                        voice.style || '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {voice.outroAudioUrl ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-ok-wash text-ok border border-[#bcd9c6] text-[13px]">
                          <Check size={10} /> Cached 📌
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-attn-wash text-attn border border-transparent text-[13px]">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleActive(voice)}
                        className={`w-8 h-4 rounded-full relative transition-colors duration-200 focus-visible:outline-none ${
                          voice.isActive ? 'bg-ink' : 'bg-rule'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full bg-black absolute top-0.25 left-0.25 transition-transform duration-200 ${
                            voice.isActive ? 'transform translate-x-4 bg-black' : 'bg-rule-2'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => handleSaveEdit(voice.id)}
                              className="p-1 hover:text-ok text-ok transition-colors"
                              title="Save Changes"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="p-1 hover:text-bad text-bad transition-colors"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleEditClick(voice)}
                              className="p-1 hover:text-gold-ink text-ink-2 transition-colors"
                              title="Edit Info"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleDeleteVoice(voice)}
                              className="p-1 hover:text-bad text-ink-2 transition-colors"
                              title="Remove Voice"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
