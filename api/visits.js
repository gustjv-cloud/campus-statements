async function fetchVisitCount(mode, ns, key) {
  const r = await fetch(`https://tallywire.cronpulse.workers.dev/${mode}/${ns}/${key}`, {
    signal: AbortSignal.timeout(4000)
  });
  if (r.status === 404) return 0;
  if (!r.ok) throw new Error(`upstream_${r.status}`);
  const d = await r.json();
  return Number(d.value) || 0;
}

export default async function handler(req, res) {
  try {
    const mode = req.query.mode === "get" ? "get" : "hit";
    const todayKst = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
    const ns = "korea-campus-2026-v2";
    const [today, total] = await Promise.all([
      fetchVisitCount(mode, ns, `day-${todayKst}`),
      fetchVisitCount(mode, ns, "total")
    ]);
    res.setHeader("Cache-Control", "no-store, max-age=0");
    return res.status(200).json({ today, total, date: todayKst });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
