"use client";

import VoicePoolManager from '../VoicePoolManager';
import AudioStorageManager from '../AudioStorageManager';
import AudioGenerationLogs from '../AudioGenerationLogs';
import NarrationDefaults from './NarrationDefaults';
import { useToast } from '../Toast';

export default function AudioTab({ tab }: { tab: 'voices' | 'files' | 'history' }) {
  const toast = useToast();
  if (tab === 'files') return <AudioStorageManager onToast={toast} />;
  if (tab === 'history') return <AudioGenerationLogs />;
  return (
    <div className="flex flex-col gap-10">
      <NarrationDefaults onToast={toast} />
      <VoicePoolManager onToast={toast} />
    </div>
  );
}
