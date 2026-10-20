import { describe, expect, it } from 'vitest';
import { findModel, prepareScript, voiceSettings } from './ttsModels';

describe('prepareScript', () => {
  const script = 'Good morning. <break time="1.5s" /> Psalm 23. <break time="1.0s" /> The Lord is my shepherd.<break time="0.5s" />';

  it('leaves SSML breaks alone for models that read them', () => {
    expect(prepareScript(script, 'eleven_flash_v2_5')).toBe(script);
    expect(prepareScript(script, 'eleven_multilingual_v2')).toBe(script);
  });

  it('turns breaks into pause tags for v3 and v4', () => {
    expect(prepareScript(script, 'eleven_v4')).toBe(
      'Good morning. [long pause] Psalm 23. [pause] The Lord is my shepherd. [short pause]'
    );
    expect(prepareScript(script, 'eleven_v3')).toContain('[long pause]');
  });

  it('treats an unknown model like the older ones', () => {
    expect(prepareScript(script, 'something_new')).toBe(script);
  });
});

describe('voiceSettings', () => {
  it('snaps stability to the steps v3 and v4 accept and drops style', () => {
    expect(voiceSettings('eleven_v4', 0.45, 0.75)).toEqual({ stability: 0.5, similarity_boost: 0.75 });
    expect(voiceSettings('eleven_v3', 0.1, 0.75)).toEqual({ stability: 0, similarity_boost: 0.75 });
  });

  it('keeps the tuned settings for the older models', () => {
    expect(voiceSettings('eleven_flash_v2_5', 0.45, 0.75)).toEqual({ stability: 0.45, similarity_boost: 0.75, style: 0.7 });
  });
});

describe('findModel', () => {
  it('knows v4', () => {
    expect(findModel('eleven_v4')?.tags).toBe(true);
  });
});
