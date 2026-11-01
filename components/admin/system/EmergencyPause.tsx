"use client";

import React, { useEffect, useState } from 'react';
import PauseSite from './PauseSite';

/** The pause switch on its own, for pages that failed to load. Reads its state from the database-free endpoint. */
export default function EmergencyPause() {
  const [state, setState] = useState<{ on: boolean; message: string; since: string | null } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/admin/site-status')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(setState)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="text-[14px] text-ink-2">Couldn’t read the pause state. Open System to try again.</p>;
  if (!state) return <p className="text-[14px] text-ink-2">Loading the pause switch…</p>;
  return <PauseSite on={state.on} message={state.message} since={state.since} />;
}
