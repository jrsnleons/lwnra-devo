import { describe, expect, it } from 'vitest';
import { contentTypeFor, kindOf, validateFileKey, validateFolder } from './r2Keys';

describe('validateFileKey', () => {
  it('accepts normal paths', () => {
    expect(validateFileKey('audio/abc-123/INTRO.mp3')).toBeNull();
    expect(validateFileKey('images/Cover (1).JPG')).toBeNull();
  });

  it('rejects traversal, empty segments and slashes at the edges', () => {
    expect(validateFileKey('../secret.mp3')).not.toBeNull();
    expect(validateFileKey('a/../b.mp3')).not.toBeNull();
    expect(validateFileKey('a//b.mp3')).not.toBeNull();
    expect(validateFileKey('/a.mp3')).not.toBeNull();
    expect(validateFileKey('a.mp3/')).not.toBeNull();
    expect(validateFileKey('')).not.toBeNull();
    expect(validateFileKey(42)).not.toBeNull();
  });

  it('rejects odd characters and unknown or risky file types', () => {
    expect(validateFileKey('a\\b.mp3')).not.toBeNull();
    expect(validateFileKey('a?b.mp3')).not.toBeNull();
    expect(validateFileKey('notes')).not.toBeNull();
    expect(validateFileKey('logo.svg')).not.toBeNull();
    expect(validateFileKey('page.html')).not.toBeNull();
  });
});

describe('validateFolder', () => {
  it('allows the root and slash-terminated folders', () => {
    expect(validateFolder('')).toBeNull();
    expect(validateFolder('audio/')).toBeNull();
    expect(validateFolder('audio/2026/')).toBeNull();
  });

  it('rejects the rest', () => {
    expect(validateFolder('audio')).not.toBeNull();
    expect(validateFolder('/audio/')).not.toBeNull();
    expect(validateFolder('../')).not.toBeNull();
    expect(validateFolder('a//')).not.toBeNull();
  });
});

describe('file types', () => {
  it('maps extensions to a type and kind', () => {
    expect(contentTypeFor('x/y.MP3')).toBe('audio/mpeg');
    expect(kindOf('x.png')).toBe('image');
    expect(kindOf('x.mp3')).toBe('audio');
    expect(kindOf('x.json')).toBe('text');
    expect(kindOf('x.bin')).toBe('other');
  });
});
