/**
 * Rules for object keys and file types in the storage manager. Pure functions
 * (no AWS client) so every route validates the same way and the rules can be
 * tested on their own.
 */

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel functions cap request bodies at 4.5 MB.
const MAX_KEY_LENGTH = 512;
const MAX_SEGMENT_LENGTH = 200;
const SEGMENT = /^[A-Za-z0-9._()+@=, -]+$/;

const TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  json: 'application/json',
  txt: 'text/plain; charset=utf-8',
  vtt: 'text/vtt; charset=utf-8',
};

export const ALLOWED_EXTENSIONS = Object.keys(TYPES);

export type FileKind = 'audio' | 'image' | 'text' | 'other';

export function extensionOf(key: string): string {
  const name = key.slice(key.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function contentTypeFor(key: string): string {
  return TYPES[extensionOf(key)] ?? 'application/octet-stream';
}

export function kindOf(key: string): FileKind {
  const type = contentTypeFor(key);
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('text/') || type === 'application/json') return 'text';
  return 'other';
}

function validSegments(path: string): string | null {
  for (const seg of path.split('/')) {
    if (!seg) return 'Names can’t be empty or contain “//”.';
    if (seg === '.' || seg === '..') return 'Names can’t be “.” or “..”.';
    if (seg.length > MAX_SEGMENT_LENGTH) return 'A name is too long.';
    if (seg !== seg.trim()) return 'Names can’t start or end with a space.';
    if (!SEGMENT.test(seg)) return 'Use letters, numbers, spaces and . _ - ( ) + @ = , only.';
  }
  return null;
}

/** An error message when `key` isn't a storable file path, otherwise null. */
export function validateFileKey(key: unknown): string | null {
  if (typeof key !== 'string' || !key) return 'A file path is required.';
  if (key.length > MAX_KEY_LENGTH) return 'That path is too long.';
  if (key.startsWith('/') || key.endsWith('/')) return 'Paths can’t start or end with “/”.';
  const bad = validSegments(key);
  if (bad) return bad;
  if (!ALLOWED_EXTENSIONS.includes(extensionOf(key))) {
    return `Files must end in one of: ${ALLOWED_EXTENSIONS.map(e => `.${e}`).join(', ')}.`;
  }
  return null;
}

/** Folder paths are "" (the root) or "a/b/" with a trailing slash. */
export function validateFolder(prefix: unknown): string | null {
  if (prefix === '' || prefix === undefined || prefix === null) return null;
  if (typeof prefix !== 'string') return 'Invalid folder.';
  if (prefix.length > MAX_KEY_LENGTH) return 'That folder path is too long.';
  if (prefix.startsWith('/') || !prefix.endsWith('/')) return 'Folders look like “audio/” (no leading slash, one trailing slash).';
  return validSegments(prefix.slice(0, -1));
}


export function baseName(key: string): string {
  return key.slice(key.lastIndexOf('/') + 1);
}

