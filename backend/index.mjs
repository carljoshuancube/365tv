// 365 TV back end, a Neon Function. DATABASE_URL is injected by Neon. Vercel forwards /api/* here.
import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
const sc = promisify(scrypt), KEEP = 180;
const db = new URL(process.env.DATABASE_URL), EP = process.env.SQL_URL || `https://${db.hostname.replace(/^[^.]+\./, "api.")}/sql`;
async function q(query, ...params) {
  const r = await fetch(EP, { method: "POST", headers: { "Neon-Connection-String": process.env.DATABASE_URL, "Content-Type": "application/json" }, body: JSON.stringify({ query, params }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.message || "database error"); return j.rows;
}
const sha = t => createHash("sha256").update(t).digest("hex");
const hash = async p => { const s = randomBytes(16).toString("hex"); return s + ":" + (await sc(p, s, 32)).toString("hex"); };
const same = async (p, h) => { const [s, k] = (h || "00:" + "0".repeat(64)).split(":"); return timingSafeEqual(await sc(p, s, 32), Buffer.from(k, "hex")) && !!h; };
const cut = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const json = (b, status = 200, cookie) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) } });
const ck = (v, age) => `tv365=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", rnd = n => Array.from({ length: n }, () => A[randomInt(32)]).join("");
const plain = p => cut(p, 60).toUpperCase().replace(/[^A-Z0-9]/g, "");

function device(ua, x = {}) {
  const m = r => (ua.match(r) || [])[1], v = s => s ? " " + s.replace(/_/g, ".") : "";
  const what = /Tizen|SMART-TV; Linux/.test(ua) ? "Samsung TV" : /Web0S|webOS/i.test(ua) ? "LG TV" : /BRAVIA/.test(ua) ? "Sony TV" : /AFT\w/.test(ua) ? "Amazon Fire TV" : /Android TV|GoogleTV|SmartTV|Smart-TV|HbbTV|CrKey|VIDAA|Hisense/i.test(ua) ? "Smart TV"
    : /iPhone/.test(ua) ? "iPhone, iOS" + v(m(/OS ([\d_]+)/)) : /iPad/.test(ua) || /Macintosh/.test(ua) && x.touch > 1 ? "iPad" : /Android/.test(ua) ? `${/Mobile/.test(ua) ? "Android phone" : "Android tablet"}${x.model || m(/Android [\d.]+; ([^;)]+)/) ? `, ${cut(x.model || m(/Android [\d.]+; ([^;)]+)/), 40)}` : ""}` : /Windows/.test(ua) ? "Windows computer" : /Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux computer" : "Unknown device";
  const br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\//.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  return cut([what, br, x.screen && /^\d+x\d+$/.test(x.screen) ? x.screen : ""].filter(Boolean).join(", "), 140);
}
const text = c => { try { return decodeURIComponent(c || ""); } catch { return ""; } };

const tidy = async () => { await q(`delete from events where at<now()-make_interval(days=>$1::int)`, KEEP); await q(`delete from sessions where last_seen<now()-make_interval(days=>$1::int)`, KEEP); };

async function api(req) {
  const H = req.headers, url = new URL(req.url), path = url.pathname.replace(/^\/(api\/)?/, "").replace(/\/$/, ""), post = req.method === "POST";
  const ip = cut(H.get("x-vercel-forwarded-for") || H.get("x-real-ip") || H.get("x-forwarded-for") || "", 200).split(",")[0].trim().slice(0, 60);
  const place = cut([text(H.get("x-vercel-ip-city")), H.get("x-vercel-ip-country")].filter(Boolean).join(", "), 80), ua = cut(H.get("user-agent"), 400);
  if (post && !/^application\/json/.test(H.get("content-type") || "")) return json({ error: "Bad request" }, 415);
  let b = {}; if (post) { const t = await req.text(); if (t.length > 20000) return json({ error: "Too much data" }, 413); try { b = JSON.parse(t) || {}; } catch { return json({ error: "Bad request" }, 400); } }
  const dev = device(ua, b.dev || {}), visitor = cut(b.visitor, 40);
  const token = (H.get("cookie") || "").match(/(?:^|; )tv365=([\w-]{20,})/)?.[1];
  const [me] = token ? await q(`select s.token_hash, s.admin, l.id login, l.expires_at, t.id, t.name from sessions s left join logins l on l.id=s.login_id left join testers t on t.id=l.tester_id where s.token_hash=$1 and s.expires_at>now() and (s.admin or (not l.blocked and l.expires_at>now()))`, sha(token)) : [];
  const ev = (kind, detail, tester = me?.id ?? null) => q(`insert into events(visitor,tester_id,kind,detail,ip,place,device) values($1,$2,$3,$4,$5,$6,$7)`, visitor, tester, kind, cut(detail, 200), ip, place, dev);
  const start = async (login, admin, days) => { const t = randomBytes(32).toString("base64url"); await q(`insert into sessions(token_hash,login_id,admin,expires_at,ip,place,device,ua) values($1,$2,$3,now()+make_interval(days=>$4::int),$5,$6,$7,$8)`, sha(t), login, admin, days, ip, place, dev, ua); return ck(t, days * 86400); };
  const busy = async (kind, n) => (await q(`select count(*)::int n from events where ip=$1 and kind=$2 and at>now()-interval '15 minutes'`, ip, kind))[0].n >= n;

  if (path === "me") return json({ admin: !!me?.admin, user: me?.name ? { name: me.name, until: me.expires_at } : null });
  if (path === "log" && post) {
    if (Math.random() < .01) await tidy();
    const L = Array.isArray(b.events) ? b.events.slice(0, 40) : [];
    if (me) await q(`update sessions set last_seen=now(), ip=$2, place=$3 where token_hash=$1`, me.token_hash, ip, place);
    if (me?.admin && !me.id) return json({ ok: true });
    if (L.length && !(await busy("visit", 300))) await q(`insert into events(at,visitor,tester_id,kind,detail,ip,place,device) select now()-make_interval(secs=>least(greatest((e->>'ago')::float,0),600)),$2,$3,e->>'k',left(e->>'d',200),$4,$5,$6 from jsonb_array_elements($1::jsonb) e`,
      JSON.stringify(L.map(e => ({ k: /^(visit|page|press|request|play|whatsapp|leave)$/.test(e.k) ? e.k : "press", d: cut(e.d, 200), ago: Number(e.ago) || 0 }))), visitor, me?.id ?? null, ip, place, dev);
    return json({ ok: true });
  }
  if (path === "register" && post) {
    const name = cut(b.name, 80), phone = cut(b.phone, 30).replace(/[^\d+]/g, ""); if (name.length < 2 || phone.length < 9) return json({ error: "Please give your name and WhatsApp number." }, 400);
    if (await busy("register", 6)) return json({ error: "Too many registrations from here. Please try again in 15 minutes." }, 429);
    const [t] = await q(`insert into testers(name,business,role,town,phone,email,ip,device,place) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, name, cut(b.business, 100), cut(b.role, 40), cut(b.town, 80), phone, cut(b.email, 120).toLowerCase(), ip, dev, place);
    await ev("register", name, t.id); return json({ ok: true });
  }
  if (path === "login" && post) {
    if (await busy("login_failed", 10)) return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
    const u = cut(b.username, 40).toLowerCase(), [l] = await q(`select l.*, t.name, l.expires_at<=now() as "over" from logins l join testers t on t.id=l.tester_id where l.username=$1`, u);
    if (!(await same(plain(b.password), l?.pass_hash))) { await ev("login_failed", u, null); return json({ error: "That username and password do not match. Check them and try again." }, 401); }
    if (l.blocked) return json({ error: "This login has been switched off. Please message us on WhatsApp." }, 403); if (l.over) return json({ error: "This test login has ended. Please register again." }, 403);
    const c = await start(l.id, false, 30); await ev("login", "", l.tester_id); return json({ user: { name: l.name, until: l.expires_at } }, 200, c);
  }
  if (path === "logout" && post) { if (me) { await q(`delete from sessions where token_hash=$1`, me.token_hash); if (me.id) await ev("logout", ""); } return json({ ok: true }, 200, ck("", 0)); }
  if (path === "admin/login" && post) {
    if (await busy("login_failed", 10)) return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
    if ((await q(`select count(*)::int n from events where kind='login_failed' and detail='backstage' and at>now()-interval '15 minutes'`))[0].n >= 40) return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
    const [a] = await q(`select pass_hash from admins where username='backstage'`); if (!(await same(cut(b.passcode, 80).toLowerCase(), a?.pass_hash))) { await ev("login_failed", "backstage", null); return json({ error: "That passcode is not right." }, 401); }
    return json({ ok: true }, 200, await start(null, true, 7));
  }
  if (!path.startsWith("admin/")) return json({ error: "Not found" }, 404);
  if (!me?.admin) return json({ error: "Please sign in to Backstage." }, 401);
  const id = Number(b.id) || 0;
  if (path === "admin/data") {
    await tidy();
    const [testers, visits, stats] = await Promise.all([
      q(`select t.*, l.id login_id, l.username, l.expires_at, l.blocked, coalesce(l.expires_at<=now(),false) as "over", (select count(*)::int from events e where e.tester_id=t.id and kind in ('page','press','play','request','whatsapp')) actions, (select max(s.last_seen) from sessions s join logins x on x.id=s.login_id where x.tester_id=t.id) last_seen, (select count(*)::int from sessions s join logins x on x.id=s.login_id where x.tester_id=t.id) visits from testers t left join lateral (select * from logins where tester_id=t.id order by id desc limit 1) l on true order by t.id desc limit 300`),
      q(`select s.created_at, s.last_seen, s.ip, s.place, s.device, t.name, t.id tester_id from sessions s join logins l on l.id=s.login_id join testers t on t.id=l.tester_id order by s.last_seen desc limit 100`),
      q(`select (select count(*)::int from testers) testers, (select count(*)::int from logins where not blocked and expires_at>now()) active, (select count(distinct visitor)::int from events where at>now()-interval '24 hours') today, (select count(distinct device)::int from events) devices`)]);
    return json({ testers, visits, stats: stats[0] });
  }
  if (path === "admin/events") { const t = Number(url.searchParams.get("tester")) || 0, all = url.searchParams.get("all") === "1";
    return json({ events: await q(`select e.at, e.kind, e.detail, e.ip, e.place, e.device, e.visitor, t.name from events e left join testers t on t.id=e.tester_id where ($1::bigint=0 or e.tester_id=$1::bigint) order by e.at desc, e.id desc limit $2::int`, t, all ? 10000 : 200) }); }
  if (path === "admin/make" && post) {
    let [t] = id ? await q(`select id,name,phone from testers where id=$1`, id) : []; const days = [7, 14, 30, 90].includes(b.days) ? b.days : 14;
    if (!t) { const name = cut(b.name, 80), phone = cut(b.phone, 30).replace(/[^\d+]/g, ""); if (name.length < 2 || phone.length < 9) return json({ error: "Enter a name and a WhatsApp number with its country code." }, 400); [t] = await q(`insert into testers(name,phone,role) values($1,$2,'Added in Backstage') returning id,name,phone`, name, phone); }
    const first = (t.name.normalize("NFD").toLowerCase().split(/\s+/)[0].replace(/[^a-z]/g, "") || "guest").slice(0, 12), username = `${first}-${rnd(4).toLowerCase()}`, p = rnd(8);
    await q(`delete from logins where tester_id=$1`, t.id);
    const [l] = await q(`insert into logins(tester_id,username,pass_hash,expires_at) values($1,$2,$3,now()+make_interval(days=>$4::int)) returning expires_at`, t.id, username, await hash(p), days);
    return json({ name: t.name, phone: t.phone, username, password: p.slice(0, 4) + "-" + p.slice(4), until: l.expires_at });
  }
  if (path === "admin/block" && post) { await q(`update logins set blocked=$2 where tester_id=$1`, id, !!b.blocked); return json({ ok: true }); }
  if (path === "admin/delete" && post) { await q(`delete from events where tester_id=$1 or (tester_id is null and visitor in (select visitor from events where tester_id=$1 and visitor<>''))`, id); await q(`delete from testers where id=$1`, id); return json({ ok: true }); }
  return json({ error: "Not found" }, 404);
}
export default { async fetch(req) { try { return await api(req); } catch (e) { console.error(e); return json({ error: "Something went wrong. Please try again." }, 500); } } };
