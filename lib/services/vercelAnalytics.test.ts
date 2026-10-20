import { describe, expect, it } from 'vitest';
import { toDays, toTop } from './vercelAnalytics';

describe('toDays', () => {
  it('fills quiet days with zeros and keeps the order asked for', () => {
    const days = toDays([{ timestamp: '2026-10-19T00:00:00.000Z', visitors: 45, pageviews: 59 }], ['2026-10-18', '2026-10-19']);
    expect(days).toEqual([
      { day: '2026-10-18', visitors: 0, pageviews: 0 },
      { day: '2026-10-19', visitors: 45, pageviews: 59 },
    ]);
  });
});

describe('toTop', () => {
  it('sorts by visitors and drops unknowns and the Others bucket', () => {
    const top = toTop([{ country: 'US', visitors: 3 }, { country: 'PH', visitors: 40 }, { country: null, visitors: 9 }, { country: 'Others', visitors: 50 }], 'country', 2);
    expect(top).toEqual([{ name: 'PH', visitors: 40 }, { name: 'US', visitors: 3 }]);
  });
});
