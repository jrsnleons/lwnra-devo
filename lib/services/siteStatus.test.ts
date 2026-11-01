import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = { get: vi.fn(), put: vi.fn() };
vi.mock('@/lib/services/r2Storage', () => ({
  getObject: (...a: unknown[]) => store.get(...a),
  putObject: (...a: unknown[]) => store.put(...a),
}));

const body = (v: unknown) => ({ Body: { transformToString: async () => JSON.stringify(v) } });
const notFound = Object.assign(new Error('nope'), { name: 'NoSuchKey' });
const saved = (n: number) => JSON.parse(store.put.mock.calls[n][1].toString());

async function load() {
  vi.resetModules();
  return import('./siteStatus');
}

beforeEach(() => {
  store.get.mockReset();
  store.put.mockReset();
  delete process.env.MAINTENANCE_MODE;
  delete process.env.MAINTENANCE_MESSAGE;
});

describe('getMaintenance', () => {
  it('is off when nothing has been saved yet', async () => {
    store.get.mockRejectedValue(notFound);
    const { getMaintenance } = await load();
    expect(await getMaintenance(true)).toMatchObject({ on: false, forced: false });
  });

  it('reads the saved pause', async () => {
    store.get.mockResolvedValue(body({ on: true, message: 'Back soon', since: '2026-11-01T00:00:00.000Z' }));
    const { getMaintenance } = await load();
    expect(await getMaintenance(true)).toEqual({ on: true, message: 'Back soon', since: '2026-11-01T00:00:00.000Z', forced: false });
  });

  it('is forced on by MAINTENANCE_MODE even when the store says off', async () => {
    process.env.MAINTENANCE_MODE = 'true';
    store.get.mockResolvedValue(body({ on: false }));
    const { getMaintenance } = await load();
    expect(await getMaintenance(true)).toMatchObject({ on: true, forced: true });
  });

  it('fails open when the store is unreachable, and keeps the last known value', async () => {
    const { getMaintenance } = await load();
    store.get.mockRejectedValueOnce(new Error('R2 down'));
    expect((await getMaintenance(true)).on).toBe(false);

    store.get.mockResolvedValueOnce(body({ on: true }));
    expect((await getMaintenance(true)).on).toBe(true);
    store.get.mockRejectedValueOnce(new Error('R2 down'));
    expect((await getMaintenance(true)).on).toBe(true);
  });

  it('serves repeat reads from memory', async () => {
    store.get.mockResolvedValue(body({ on: false }));
    const { getMaintenance } = await load();
    await getMaintenance();
    await getMaintenance();
    expect(store.get).toHaveBeenCalledTimes(1);
  });
});

describe('setMaintenance', () => {
  it('writes the pause with a start time and trims the message', async () => {
    store.get.mockRejectedValue(notFound);
    const { setMaintenance } = await load();
    const result = await setMaintenance(true, '  Back Friday  ');
    expect(saved(0)).toMatchObject({ on: true, message: 'Back Friday' });
    expect(saved(0).since).toEqual(expect.any(String));
    expect(saved(0)).not.toHaveProperty('forced');
    expect(result.on).toBe(true);
  });

  it('keeps the start time when only the message changes, and clears it when turned off', async () => {
    store.get.mockResolvedValue(body({ on: true, message: 'a', since: '2026-11-01T00:00:00.000Z' }));
    const { setMaintenance } = await load();
    await setMaintenance(true, 'b');
    expect(saved(0).since).toBe('2026-11-01T00:00:00.000Z');
    await setMaintenance(false);
    expect(saved(1)).toMatchObject({ on: false, since: null });
  });

  it('throws when the store is unreachable so the admin sees the failure', async () => {
    store.get.mockRejectedValue(new Error('R2 down'));
    const { setMaintenance } = await load();
    await expect(setMaintenance(true)).rejects.toThrow('R2 down');
  });
});
