/**
 * Browse ElevenLabs voices to add to the narration pool: the shared Voice
 * Library (thousands of community and professional voices) and the voices
 * already on this ElevenLabs account. Library voices are copied into the
 * account when added, which ElevenLabs requires before they can be used.
 */

const ELEVENLABS_BASE = 'https://api.elevenlabs.io';
const PAGE_SIZE = 24;

export type VoiceSource = 'library' | 'account';

export interface BrowseFilters {
  search?: string;
  gender?: string;
  age?: string;
  accent?: string;
  useCase?: string;
  /** Library: page number. Account: the token from the previous page. */
  page?: string;
}

export interface BrowsedVoice {
  voiceId: string;
  /** Set for library voices: the owner, needed to copy it into the account. */
  ownerId: string | null;
  name: string;
  gender: string | null;
  age: string | null;
  accent: string | null;
  description: string | null;
  useCase: string | null;
  previewUrl: string | null;
}

export interface BrowsePage {
  voices: BrowsedVoice[];
  /** Pass back as `page` for more, or null when there is no more. */
  next: string | null;
}

function apiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set, so voices cannot be browsed.');
  return key;
}

const clean = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/_/g, ' ').trim();
  return s ? s : null;
};

/** Shape one entry of GET /v1/shared-voices. */
export function fromLibrary(v: Record<string, any>): BrowsedVoice {
  return {
    voiceId: String(v.voice_id),
    ownerId: v.public_owner_id ? String(v.public_owner_id) : null,
    name: String(v.name ?? 'Unnamed voice'),
    gender: clean(v.gender),
    age: clean(v.age),
    accent: clean(v.accent),
    description: clean(v.description) ?? clean(v.descriptive),
    useCase: clean(v.use_case),
    previewUrl: typeof v.preview_url === 'string' ? v.preview_url : null,
  };
}

/** Shape one entry of GET /v2/voices (this account's voices). */
export function fromAccount(v: Record<string, any>): BrowsedVoice {
  const labels = (v.labels ?? {}) as Record<string, unknown>;
  return {
    voiceId: String(v.voice_id),
    ownerId: null,
    name: String(v.name ?? 'Unnamed voice'),
    gender: clean(labels.gender),
    age: clean(labels.age),
    accent: clean(labels.accent),
    description: clean(v.description) ?? clean(labels.description) ?? clean(labels.descriptive),
    useCase: clean(labels.use_case) ?? clean(labels['use case']),
    previewUrl: typeof v.preview_url === 'string' ? v.preview_url : null,
  };
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${ELEVENLABS_BASE}${path}`, {
    ...init,
    headers: { 'xi-api-key': apiKey(), 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body?.detail;
    const message = typeof detail === 'string' ? detail : detail?.message;
    throw new Error(message ? `ElevenLabs: ${message}` : `ElevenLabs returned ${res.status}.`);
  }
  return body;
}

export async function browseVoices(source: VoiceSource, f: BrowseFilters): Promise<BrowsePage> {
  if (source === 'account') {
    const q = new URLSearchParams({ page_size: String(PAGE_SIZE) });
    if (f.search) q.set('search', f.search);
    if (f.page) q.set('next_page_token', f.page);
    const data = await call(`/v2/voices?${q}`);
    return {
      voices: (data.voices ?? []).map(fromAccount),
      next: data.has_more && data.next_page_token ? String(data.next_page_token) : null,
    };
  }

  const page = Math.max(0, Number(f.page) || 0);
  const q = new URLSearchParams({ page_size: String(PAGE_SIZE), page: String(page) });
  if (f.search) q.set('search', f.search);
  if (f.gender) q.set('gender', f.gender);
  if (f.age) q.set('age', f.age);
  if (f.accent) q.set('accent', f.accent);
  if (f.useCase) q.set('use_cases', f.useCase);
  const data = await call(`/v1/shared-voices?${q}`);
  return {
    voices: (data.voices ?? []).map(fromLibrary),
    next: data.has_more ? String(page + 1) : null,
  };
}

/**
 * Copy a Voice Library voice into this ElevenLabs account and return the ID
 * to narrate with. Account voices need no copy.
 */
export async function addToAccount(voice: { voiceId: string; ownerId: string | null; name: string }): Promise<string> {
  if (!voice.ownerId) return voice.voiceId;
  const data = await call(`/v1/voices/add/${encodeURIComponent(voice.ownerId)}/${encodeURIComponent(voice.voiceId)}`, {
    method: 'POST',
    body: JSON.stringify({ new_name: voice.name }),
  });
  return String(data.voice_id ?? voice.voiceId);
}
