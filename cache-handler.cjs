// Next.js cache handler that keeps page refreshes in sync across server processes.
//
// Hostinger runs this app as more than one Node process (LiteSpeed starts them
// per hostname and under load). Next's built-in cache keeps the list of
// refreshed tags (revalidateTag / revalidatePath) in each process's memory, so
// when the nightly sync refreshed the home page in one process, the others kept
// serving yesterday's devotional (2026-12-01).
//
// This handler is Next's own file-system cache plus one shared file next to it:
// when any process refreshes a tag, the time is written to shared-tags.json;
// before every cache read, each process loads changes from that file into its
// own list. The cached pages already live on the same disk, so that's all it
// takes for every process to agree.
//
// Wired up in next.config.ts (`cacheHandler`). See Next's self-hosting guide,
// "Multi-Instance Cache Coordination".

const fs = require('node:fs');
const path = require('node:path');
const FileSystemCache = require('next/dist/server/lib/incremental-cache/file-system-cache.js').default;
const { tagsManifest } = require('next/dist/server/lib/incremental-cache/tags-manifest.external.js');

let sharedFile = null;
let lastSeenMtime = 0;

/** Copy newer refresh times from the shared file into this process's tag list. */
function pullSharedTags() {
  if (!sharedFile) return;
  let stat;
  try {
    stat = fs.statSync(sharedFile);
  } catch {
    return; // nothing shared yet
  }
  if (stat.mtimeMs === lastSeenMtime) return;
  lastSeenMtime = stat.mtimeMs;
  let shared;
  try {
    shared = JSON.parse(fs.readFileSync(sharedFile, 'utf8'));
  } catch {
    return; // being written by another process; next read picks it up
  }
  for (const [tag, entry] of Object.entries(shared)) {
    const mine = tagsManifest.get(tag) || {};
    const merged = { ...mine };
    if (typeof entry.expired === 'number' && !(mine.expired >= entry.expired)) merged.expired = entry.expired;
    if (typeof entry.stale === 'number' && !(mine.stale >= entry.stale)) merged.stale = entry.stale;
    tagsManifest.set(tag, merged);
  }
}

/** Record this process's refresh of `tags` in the shared file (merged, written atomically). */
function pushSharedTags(tags) {
  if (!sharedFile) return;
  let shared = {};
  try {
    shared = JSON.parse(fs.readFileSync(sharedFile, 'utf8'));
  } catch {
    // first write, or unreadable: start fresh
  }
  for (const tag of tags) {
    const mine = tagsManifest.get(tag);
    if (!mine) continue;
    const prev = shared[tag] || {};
    shared[tag] = {
      ...(Math.max(prev.expired ?? 0, mine.expired ?? 0) ? { expired: Math.max(prev.expired ?? 0, mine.expired ?? 0) } : {}),
      ...(Math.max(prev.stale ?? 0, mine.stale ?? 0) ? { stale: Math.max(prev.stale ?? 0, mine.stale ?? 0) } : {}),
    };
  }
  try {
    fs.mkdirSync(path.dirname(sharedFile), { recursive: true });
    const tmp = `${sharedFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(shared));
    fs.renameSync(tmp, sharedFile);
  } catch (err) {
    console.error('cache-handler: could not share revalidated tags', err);
  }
}

module.exports = class SharedTagsCacheHandler extends FileSystemCache {
  constructor(options) {
    super(options);
    if (options.serverDistDir) sharedFile = path.join(options.serverDistDir, '..', 'cache', 'shared-tags.json');
  }

  async get(...args) {
    pullSharedTags();
    return super.get(...args);
  }

  async revalidateTag(tags, durations) {
    pullSharedTags();
    await super.revalidateTag(tags, durations);
    pushSharedTags(typeof tags === 'string' ? [tags] : tags);
  }
};
