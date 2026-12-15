const NS = "korea-campus-2026-v2";
const CACHE_TTL_MS = 20_000;

function getCache() {
  if (!globalThis.__voteCache) {
    globalThis.__voteCache = new Map();
  }
  return globalThis.__voteCache;
}

function safeKey(id) {
  return String(id || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

async function fetchCount(mode, type, key) {
  try {
    const r = await fetch(`https://tallywire.cronpulse.workers.dev/${mode}/${NS}/${type}-${key}`, {
      signal: AbortSignal.timeout(4000)
    });
    if (r.status === 404) return 0;
    if (!r.ok) return 0;
    const d = await r.json();
    return Number(d.value) || 0;
  } catch {
    return 0;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  const cache = getCache();
  try {
    const hit = req.query.hit;
    const id = req.query.id;

    if (id && (hit === "up" || hit === "down")) {
      const k = safeKey(id);
      if (!k) return res.status(400).json({ error: "invalid_id" });
      const other = hit === "up" ? "down" : "up";
      const [hitVal, otherVal] = await Promise.all([
        fetchCount("hit", hit, k),
        fetchCount("get", other, k)
      ]);
      const result = {
        up: hit === "up" ? hitVal : otherVal,
        down: hit === "down" ? hitVal : otherVal
      };
      cache.set(id, { ...result, ts: Date.now() });
      return res.status(200).json({ id, ...result });
    }

    const rawIds = String(req.query.ids || "");
    const ids = rawIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 40);

    if (!ids.length) {
      return res.status(200).json({ votes: {} });
    }

    const now = Date.now();
    const entries = await Promise.all(
      ids.map(async (itemId) => {
        const cached = cache.get(itemId);
        if (cached && now - cached.ts < CACHE_TTL_MS) {
          return [itemId, { up: cached.up, down: cached.down }];
        }
        const k = safeKey(itemId);
        const [up, down] = await Promise.all([
          fetchCount("get", "up", k),
          fetchCount("get", "down", k)
        ]);
        cache.set(itemId, { up, down, ts: now });
        return [itemId, { up, down }];
      })
    );

    return res.status(200).json({ votes: Object.fromEntries(entries) });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
