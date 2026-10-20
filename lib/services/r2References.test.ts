import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({
  prisma: {
    devotionalAudio: {
      findMany: vi.fn(async () => [
        { audioUrl: 'https://cdn.example.com/audio/d1/intro.mp3' },
        { audioUrl: 'https://cdn.example.com/media/audio/d2/prayer%20one.mp3' },
      ]),
    },
    voicePool: { findMany: vi.fn(async () => [{ outroAudioUrl: 'https://cdn.example.com/audio/outros/v1.mp3' }]) },
  },
}));

import { findUnusedKeys } from './r2References';

describe('findUnusedKeys', () => {
  it('keeps files a stored URL points at, even behind a path prefix, and returns the rest', async () => {
    const unused = await findUnusedKeys([
      'audio/d1/intro.mp3',
      'audio/d2/prayer one.mp3',
      'audio/outros/v1.mp3',
      'audio/d1/old-take.mp3',
      'notes.txt',
    ]);
    expect(unused).toEqual(['audio/d1/old-take.mp3', 'notes.txt']);
  });
});
