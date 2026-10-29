import { describe, expect, it } from 'vitest';
import { DEFAULT_MESSAGE, isHardMaintenance, maintenanceMessage, renderMaintenanceHtml, showsMaintenancePage } from './maintenanceMode';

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

describe('maintenance message', () => {
  it('defaults to the Nov 1 text and can be overridden', () => {
    expect(maintenanceMessage({})).toBe(DEFAULT_MESSAGE);
    expect(DEFAULT_MESSAGE).toContain('November 1');
    expect(maintenanceMessage({ MAINTENANCE_MESSAGE: '  Back Friday.  ' })).toBe('Back Friday.');
    expect(maintenanceMessage({ MAINTENANCE_MESSAGE: '   ' })).toBe(DEFAULT_MESSAGE);
  });
  it('escapes the message so it cannot inject markup', () => {
    const html = renderMaintenanceHtml('<script>x</script> & "q"');
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt; &amp; &quot;q&quot;');
    expect(html).toContain('We’ll be right back');
    expect(html).toContain('href="https://www.facebook.com/lwnra"');
  });
});
