import { describe, expect, it } from 'vitest';
import { isHardMaintenance, showsMaintenancePage } from './maintenanceMode';

describe('isHardMaintenance', () => {
  it('is on only when MAINTENANCE_MODE is exactly "true"', () => {
    expect(isHardMaintenance({ MAINTENANCE_MODE: 'true' })).toBe(true);
    expect(isHardMaintenance({ MAINTENANCE_MODE: 'false' })).toBe(false);
    expect(isHardMaintenance({})).toBe(false);
  });
});

describe('showsMaintenancePage', () => {
  it('covers reader pages and public APIs', () => {
    for (const p of ['/', '/archive', '/api/audio/abc', '/api/stats']) expect(showsMaintenancePage(p)).toBe(true);
  });
  it('leaves admin, framework internals and static files alone', () => {
    for (const p of ['/admin', '/admin/system', '/api/admin/login', '/_next/static/x.js', '/sw.js', '/maintenance.html', '/icons/icon-192.png'])
      expect(showsMaintenancePage(p)).toBe(false);
  });
});
