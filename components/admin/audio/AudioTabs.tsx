"use client";

import { useState } from 'react';
import VoicePoolManager from '../VoicePoolManager';
import AudioStorageManager from '../AudioStorageManager';
import FileManager from '../FileManager';
import AudioGenerationLogs from '../AudioGenerationLogs';
import AudioUsage from './AudioUsage';
import NarrationDefaults from './NarrationDefaults';
import VoiceBrowser from './VoiceBrowser';
import { useToast } from '../Toast';

export default function AudioTab({ tab }: { tab: 'voices' | 'files' | 'storage' | 'history' | 'usage' }) {
  const toast = useToast();
  // Bumped when a voice is added from the browser, so the pool and the
  // default-voice list reload with it.
  const [poolVersion, setPoolVersion] = useState(0);
  if (tab === 'files') return <FileManager onToast={toast} />;
  if (tab === 'storage') return <AudioStorageManager onToast={toast} />;
  if (tab === 'history') return <AudioGenerationLogs />;
  if (tab === 'usage') return <AudioUsage />;
  return (
    <div className="flex flex-col gap-10">
      <NarrationDefaults key={`d${poolVersion}`} onToast={toast} />
      <VoicePoolManager key={`p${poolVersion}`} onToast={toast} />
      <VoiceBrowser onToast={toast} onAdded={() => setPoolVersion(v => v + 1)} />
    </div>
  );
}
