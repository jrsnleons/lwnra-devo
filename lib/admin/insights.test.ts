import { describe, expect, it } from 'vitest';
import { syncState } from './insights';

describe('syncState', () => {
  it('is empty when nothing ran', () => {
    expect(syncState([]).state).toBe('none');
  });
  it('counts a day with a failure then a successful retry as a success', () => {
    const s = syncState([{ status: 'FAILED', postsSynced: 0 }, { status: 'SUCCESS', postsSynced: 1 }]);
    expect(s).toEqual({ state: 'new', runs: 2, failed: 1, posts: 1 });
  });
  it('tells a run with no new posts apart from one that added a devotional', () => {
    expect(syncState([{ status: 'SUCCESS', postsSynced: 0 }]).state).toBe('quiet');
  });
  it('is failed when every run failed', () => {
    expect(syncState([{ status: 'FAILED', postsSynced: 0 }]).state).toBe('failed');
  });
});
