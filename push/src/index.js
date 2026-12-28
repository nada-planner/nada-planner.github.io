// خادم تذكيرات ندى. يحفظ عنوان إشعارات الجهاز وأوقات التذكير فقط، ولا يستقبل نص أي مهمة ولا اسم أي شخص.
const SITE = 'https://nada-planner.github.io';
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const PER_RUN = 35; // الخطة المجانية تسمح بـ٥٠ اتصالًا في كل تشغيل
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = o => b64(new TextEncoder().encode(JSON.stringify(o)));
const now = () => Math.floor(Date.now() / 60000);
let keys, ready;

async function setup(db) {
  ready ||= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS k (id INTEGER PRIMARY KEY, pub TEXT, prv TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS d (e TEXT PRIMARY KEY, n INTEGER, l TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS dn ON d (n)'),
    db.prepare('CREATE TABLE IF NOT EXISTS s (day INTEGER, code INTEGER, c INTEGER, PRIMARY KEY (day, code))'), // عدد الرسائل حسب نتيجة الإرسال، بدون أي جهاز
  ]).catch(e => { ready = null; throw e; });
  await ready;
  if (keys) return keys;
  const read = () => db.prepare('SELECT pub, prv FROM k WHERE id = 1').first();
  let r = await read();
  if (!r) {
    const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    await db.prepare('INSERT OR IGNORE INTO k VALUES (1, ?, ?)')
      .bind(b64(await crypto.subtle.exportKey('raw', p.publicKey)), JSON.stringify(await crypto.subtle.exportKey('jwk', p.privateKey))).run();
    r = await read();
  }
  return keys = { pub: r.pub, prv: await crypto.subtle.importKey('jwk', JSON.parse(r.prv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}

const passes = {};
async function pass(aud) {
  const t = Math.floor(Date.now() / 1000);
  if (passes[aud]?.exp > t + 3600) return passes[aud].v;
  const exp = t + 12 * 3600, body = text({ typ: 'JWT', alg: 'ES256' }) + '.' + text({ aud, exp, sub: SITE });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.prv, new TextEncoder().encode(body));
  return (passes[aud] = { exp, v: `vapid t=${body}.${b64(sig)}, k=${keys.pub}` }).v;
}

function endpoint(v) {
  try {
    const u = new URL(v);
    return typeof v === 'string' && v.length < 1000 && u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname) ? v : '';
  } catch { return ''; }
}

export default {
  async fetch(req, env) {
    const head = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const out = (o, status = 200) => Response.json(o, { status, headers: head });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/') return out({ ok: true, key: (await setup(env.DB)).pub });
    if (req.method !== 'POST' || path !== '/sync') return out({ ok: false }, 404);
    if (req.headers.get('Origin') !== SITE) return out({ ok: false }, 403);
    const raw = await req.text();
    if (raw.length > 8000) return out({ ok: false }, 413);
    let b; try { b = JSON.parse(raw); } catch { return out({ ok: false }, 400); }
    const e = endpoint(b?.e);
    if (!e || !Array.isArray(b.at)) return out({ ok: false }, 400);
    await setup(env.DB);
    const t = now(), l = [...new Set(b.at.filter(x => Number.isInteger(x) && x > t && x < t + 600000))].sort((x, y) => x - y).slice(0, 200);
    if (l.length) await env.DB.prepare('INSERT INTO d VALUES (?1, ?2, ?3) ON CONFLICT (e) DO UPDATE SET n = ?2, l = ?3').bind(e, l[0], JSON.stringify(l)).run();
    else await env.DB.prepare('DELETE FROM d WHERE e = ?').bind(e).run();
    return out({ ok: true, count: l.length });
  },

  async scheduled(_, env) {
    await setup(env.DB);
    const t = now();
    const { results } = await env.DB.prepare('SELECT e, n, l FROM d WHERE n <= ? ORDER BY n LIMIT ?').bind(t, PER_RUN).all();
    if (!results.length) return;
    const codes = [];
    const work = await Promise.all(results.map(async r => {
      let status = 0;
      if (t - r.n <= 120) try {
        const x = await fetch(r.e, { method: 'POST', redirect: 'manual', headers: { Authorization: await pass(new URL(r.e).origin), TTL: '3600', Urgency: 'high', 'Content-Length': '0' } });
        status = x.status; await x.body?.cancel();
      } catch {}
      codes.push(status);
      // تعذر مؤقت: نعيد المحاولة في الدقيقة التالية لمدة عشر دقائق
      if ((status === 429 || status >= 500) && t - r.n < 10) return null;
      const next = JSON.parse(r.l).filter(x => x > t);
      return status === 404 || status === 410 || !next.length
        ? env.DB.prepare('DELETE FROM d WHERE e = ? AND l = ?').bind(r.e, r.l)
        : env.DB.prepare('UPDATE d SET n = ?, l = ? WHERE e = ? AND l = ?').bind(next[0], JSON.stringify(next), r.e, r.l);
    }));
    const day = Math.floor(t / 1440), q = work.filter(Boolean), sum = {};
    for (const c of codes) sum[c] = (sum[c] || 0) + 1;
    for (const c in sum) q.push(env.DB.prepare('INSERT INTO s VALUES (?1, ?2, ?3) ON CONFLICT (day, code) DO UPDATE SET c = c + ?3').bind(day, +c, sum[c]));
    if (q.length) await env.DB.batch(q);
  },
};
