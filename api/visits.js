export default async function handler(req, res) {
  try {
    const mode = req.query.mode === "get" ? "get" : "hit";
    const todayKst = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
    const ns = "korea-campus-2026";
    const [rDay, rTot] = await Promise.all([
      fetch(`https://abacus.jasoncameron.dev/${mode}/${ns}/day-${todayKst}`),
      fetch(`https://abacus.jasoncameron.dev/${mode}/${ns}/total`)
    ]);
    if (!rDay.ok || !rTot.ok) {
      return res.status(502).json({ error: "upstream_failed" });
    }
    const [dDay, dTot] = await Promise.all([rDay.json(), rTot.json()]);
    res.setHeader("Cache-Control", "no-store, max-age=0");
    return res.status(200).json({ today: dDay.value, total: dTot.value, date: todayKst });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
