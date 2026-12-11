// 가계부메이트 아이폰 위젯 저장소 (Cloudflare Pages Functions + D1)
// 사람마다 남이 모르는 열쇠(32자리)로 위젯에 보일 요약만 넣고 꺼내요.
const OK = /^[a-f0-9]{32}$/;
const H = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store" };
const res = (body, status = 200) => new Response(body, { status, headers: H });
const keyOf = (u) => { const k = u.searchParams.get("k") || ""; return OK.test(k) ? (u.searchParams.get("c") ? k + ":c" : k) : ""; };
const MAKE = "CREATE TABLE IF NOT EXISTS w (k TEXT PRIMARY KEY, v TEXT NOT NULL, t INTEGER NOT NULL)";
const noTable = (e) => /no such table/i.test(String(e && e.message || e));

export async function onRequestGet({ request, env }) {
  const k = keyOf(new URL(request.url)); if (!k) return res('{"error":"key"}', 400);
  try {
    const row = await env.DB.prepare("SELECT v FROM w WHERE k = ?").bind(k).first();
    return row ? res(row.v) : res('{"error":"none"}', 404);
  } catch (e) { return noTable(e) ? res('{"error":"none"}', 404) : res('{"error":"busy"}', 503); }
}

export async function onRequestPost({ request, env }) {
  const u = new URL(request.url), k = keyOf(u); if (!k) return res('{"error":"key"}', 400);
  const body = await request.text(), pic = !!u.searchParams.get("c");
  if (body.length > (pic ? 150000 : 4000)) return res('{"error":"big"}', 413);
  if (!pic && body !== "-") { try { JSON.parse(body); } catch { return res('{"error":"json"}', 400); } }
  const run = () => body === "-" ? env.DB.prepare("DELETE FROM w WHERE k = ?").bind(k).run()
    : env.DB.prepare("INSERT INTO w (k, v, t) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, t = excluded.t").bind(k, body, Date.now()).run();
  try { await run(); }
  catch (e) { if (!noTable(e)) return res('{"error":"busy"}', 503); try { await env.DB.prepare(MAKE).run(); await run(); } catch { return res('{"error":"busy"}', 503); } }
  return res('{"ok":true}');
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: { ...H, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" } });
}
