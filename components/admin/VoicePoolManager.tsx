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
          <h2 className="text-lg font-serif text-[#f0e8d8] font-normal">Voice Pool</h2>
          <p className="text-xs text-[#5a5550] font-sans mt-0.5">
            Manage ElevenLabs voices used for random audio generation.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-sans uppercase tracking-wider bg-[#c9a96e]/10 border border-[#c9a96e]/20 text-[#c9a96e] hover:bg-[#c9a96e]/20 rounded transition-colors"
        >
          {showAddForm ? <X size={12} /> : <Plus size={12} />}
          {showAddForm ? 'Cancel' : 'Add Voice'}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddVoice}
          className="bg-[#111009] border border-[#2a251b] rounded p-5 space-y-4 max-w-xl animate-in"
        >
          <h3 className="text-xs font-sans font-semibold tracking-wider uppercase text-[#c9a96e]">
            Add ElevenLabs Voice
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider text-[#4a4540] font-sans">
                ElevenLabs Voice ID
              </label>
              <input
                type="text"
                value={newVoiceId}
                onChange={(e) => setNewVoiceId(e.target.value)}
                placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                className="w-full bg-black/40 border border-[#2a251b] rounded px-3 py-2 text-sm text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50 placeholder-[#4a4540]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider text-[#4a4540] font-sans">
                Display Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Rachel"
                className="w-full bg-black/40 border border-[#2a251b] rounded px-3 py-2 text-sm text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50 placeholder-[#4a4540]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider text-[#4a4540] font-sans">
                Gender
              </label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value)}
                className="w-full bg-black/40 border border-[#2a251b] rounded px-3 py-2 text-sm text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider text-[#4a4540] font-sans">
                Style / Description
              </label>
              <input
                type="text"
                value={newStyle}
                onChange={(e) => setNewStyle(e.target.value)}
                placeholder="e.g. warm, calm, narrator"
                className="w-full bg-black/40 border border-[#2a251b] rounded px-3 py-2 text-sm text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]/50 placeholder-[#4a4540]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 text-[11px] font-sans uppercase tracking-wider bg-[#c9a96e] hover:bg-[#b0925c] text-black font-semibold disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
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
        <div className="flex flex-col items-center justify-center py-12 text-[#5a5550]">
          <Loader2 className="animate-spin text-[#c9a96e] mb-3" size={24} />
          <span className="text-xs font-sans">Loading voice pool...</span>
        </div>
      ) : voices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-[#1e1c18] rounded bg-[#111009]/20 text-[#5a5550] text-center">
          <Volume2 size={24} className="mb-2 opacity-40 text-[#c9a96e]" />
          <p className="text-sm font-serif text-[#9a8f82]">Voice Pool Empty</p>
          <p className="text-xs font-sans max-w-xs mt-1">
            Add at least one active voice ID from ElevenLabs to enable devotional narration generation.
          </p>
        </div>
      ) : (
        <div className="border border-[#1e1c18] rounded overflow-x-auto">
          <table className="w-full text-left border-collapse font-sans text-xs">
            <thead>
              <tr className="bg-[#111009] border-b border-[#1e1c18] text-[#5a5550] uppercase tracking-wider text-[9px]">
                <th className="py-3 px-4 font-semibold">Voice Name</th>
                <th className="py-3 px-4 font-semibold">ElevenLabs Voice ID</th>
                <th className="py-3 px-4 font-semibold">Gender</th>
                <th className="py-3 px-4 font-semibold">Style</th>
                <th className="py-3 px-4 font-semibold text-center">OUTRO Cache</th>
                <th className="py-3 px-4 font-semibold text-center">Active</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1c18] text-[#9a8f82]">
              {voices.map((voice) => {
                const isEditing = editingId === voice.id;
                return (
                  <tr
                    key={voice.id}
                    className={`hover:bg-[#111009]/40 transition-colors ${
                      !voice.isActive ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-serif text-sm text-[#f0e8d8]">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="bg-black/80 border border-[#c9a96e]/30 rounded px-2 py-1 text-xs text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]"
                        />
                      ) : (
                        voice.name
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] opacity-60">
                      {voice.voiceId}
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      {isEditing ? (
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value)}
                          className="bg-black/80 border border-[#c9a96e]/30 rounded px-1.5 py-1 text-xs text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]"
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
                          className="bg-black/80 border border-[#c9a96e]/30 rounded px-2 py-1 text-xs text-[#f0e8d8] font-sans focus:outline-none focus:border-[#c9a96e]"
                        />
                      ) : (
                        voice.style || '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {voice.outroAudioUrl ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/40 text-emerald-400 border border-emerald-900/30 text-[10px]">
                          <Check size={10} /> Cached 📌
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/20 text-amber-500 border border-amber-900/10 text-[10px]">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleActive(voice)}
                        className={`w-8 h-4 rounded-full relative transition-colors duration-200 focus:outline-none ${
                          voice.isActive ? 'bg-[#c9a96e]' : 'bg-[#2a251b]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full bg-black absolute top-0.25 left-0.25 transition-transform duration-200 ${
                            voice.isActive ? 'transform translate-x-4 bg-black' : 'bg-[#4a4540]'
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
                              className="p-1 hover:text-emerald-400 text-emerald-500/80 transition-colors"
                              title="Save Changes"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="p-1 hover:text-red-400 text-red-500/80 transition-colors"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleEditClick(voice)}
                              className="p-1 hover:text-[#c9a96e] text-[#5a5550] transition-colors"
                              title="Edit Info"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleDeleteVoice(voice)}
                              className="p-1 hover:text-red-400 text-[#5a5550] transition-colors"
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
