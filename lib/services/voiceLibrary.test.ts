import { describe, expect, it } from 'vitest';
import { fromAccount, fromLibrary } from './voiceLibrary';

describe('fromLibrary', () => {
  it('keeps the owner so the voice can be copied into the account', () => {
    const v = fromLibrary({
      public_owner_id: 'owner1',
      voice_id: 'abc',
      name: 'Grace',
      gender: 'female',
      age: 'middle_aged',
      accent: 'british',
      descriptive: 'calm',
      use_case: 'narrative_story',
      preview_url: 'https://example.com/p.mp3',
    });
    expect(v).toEqual({
      voiceId: 'abc',
      ownerId: 'owner1',
      name: 'Grace',
      gender: 'female',
      age: 'middle aged',
      accent: 'british',
      description: 'calm',
      useCase: 'narrative story',
      previewUrl: 'https://example.com/p.mp3',
    });
  });
});

describe('fromAccount', () => {
  it('reads details from labels and has no owner', () => {
    const v = fromAccount({ voice_id: 'x', name: 'Adam', labels: { gender: 'male', accent: 'american' }, preview_url: null });
    expect(v.ownerId).toBeNull();
    expect(v.gender).toBe('male');
    expect(v.accent).toBe('american');
    expect(v.previewUrl).toBeNull();
  });
});
