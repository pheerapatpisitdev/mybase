// วงล้อจับคู่ชุด (/spin): เก็บสถานะไว้ใน kv แถวเดียวชื่อ "spin" จึงไม่ต้องแก้ตาราง และไม่ชนกับข้อมูลเสื้อผ้าเดิม
// state = { dirty:[itemId], off:[itemId], img:{ itemId:{ p:'/p/…' รูปตัดแล้ว, src:'/p/…' รูปต้นฉบับ, m:{ขนาดและสี} } } }
import { matchPairs } from './match.js';
const KEY = 'spin', DAILY_AI = 30; // หน้าเว็บเป็นสาธารณะ จึงจำกัดจำนวนรูปที่ให้ Gemini ทำต่อวัน
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const ids = a => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && x.length <= 40))].slice(0, 1000) : [];
const meta = m => { m = m && typeof m === 'object' ? m : {}; return { w: num(m.w, 8, 4000, 600), h: num(m.h, 8, 4000, 600), bw: num(m.bw, .2, 1, .7), ww: num(m.ww, .2, 1, .7), ax: num(m.ax, 0, 1, .5), dy: num(m.dy, 0, .3, 0), tone: /^#[0-9a-f]{6}$/i.test(m.tone) ? m.tone : '#777777', L: num(m.L, 0, 100, 40), C: num(m.C, 0, 150, 5) }; };

// h = ฟังก์ชันเดิมของ worker.js ที่ส่งเข้ามาใช้ร่วมกัน
export function makeSpin(h) {
  const load = async env => { let s = {}; try { s = JSON.parse(await h.kvGet(env, KEY) || '{}') || {}; } catch (e) {} return { dirty: ids(s.dirty), off: ids(s.off), img: s.img && typeof s.img === 'object' ? s.img : {} }; };
  const store = (env, s) => h.kvSet(env, KEY, JSON.stringify(s));

  async function clean(env, id) {
    if (!env.GEMINI_API_KEY) return h.json({ error: 'no_key' }, 400);
    const it = await h.getItem(env, id); if (!it || !h.isClothes(it)) return h.json({ error: 'not_found' }, 404);
    const ph = it.photo && await h.photoBytes(env, it.photo); if (!ph) return h.json({ error: 'no_photo' }, 400);
    const day = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    let q = {}; try { q = JSON.parse(await h.kvGet(env, 'spin_quota') || '{}') || {}; } catch (e) {}
    const used = q.d === day ? +q.n || 0 : 0; if (used >= DAILY_AI) return h.json({ error: 'daily_limit' }, 429);
    await h.kvSet(env, 'spin_quota', JSON.stringify({ d: day, n: used + 1 }));
    const text = [it.name, it.color].join(' ').toLowerCase(), key = /เขียว|green|olive|มิ้น|mint|teal/.test(text) ? 'magenta' : 'green';
    const lower = ['bottom', 'jeans'].includes(it.cat);
    const prompt = `Product cut-out photo of ONE garment only: ${it.name}${it.color ? ', colour ' + it.color : ''}${it.brand ? ', ' + it.brand : ''}. The reference image shows it, possibly inside a shop screenshot, on a hanger, folded, cropped or worn by a person. Show the same garment alone, front view, upright, perfectly flat lay, centred, the entire garment visible with a margin on every side${lower ? ', waistband at the top, both legs straight down side by side' : ', collar at the top, sleeves hanging down and slightly away from the body'}. Copy colour, pattern, fabric, logo and details faithfully. No person, hanger, hands, other clothes, interface, text or shadow. Background: one perfectly uniform solid ${key === 'green' ? 'chroma key green #00B140' : 'magenta #FF00FF'}, no gradient, no shadow.`;
    const parts = [{ text: prompt }, { inline_data: { mime_type: ph.mime, data: h.b64(ph.bytes) } }];
    const models = [...new Set([env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'].map(m => String(m).replace(/[^\w.\-]/g, '')))];
    let r; for (const m of models) { r = await h.imageModel(env, m, parts); if (!r.error || !/busy|model_unavailable|failed/.test(r.error)) break; }
    return r.image ? h.json({ image: r.image, key, src: it.photo }) : h.json({ error: r.error || 'failed' }, 502);
  }

  async function api(req, env, parts) { // parts = ['api','spin',คำสั่ง,id]
    const m = req.method, id = parts[3] ? decodeURIComponent(parts[3]).slice(0, 40) : '';
    if (!parts[2] && m === 'GET') {
      const rows = await env.DB.prepare('SELECT data FROM items').all();
      return h.json({ ...await load(env), match: matchPairs(rows.results.map(r => JSON.parse(r.data)).filter(h.isClothes)) });
    }
    if (!parts[2] && m === 'PUT') {
      const b = await req.json().catch(() => null); if (!b || typeof b !== 'object') return h.json({ error: 'bad' }, 400);
      const s = await load(env); if ('dirty' in b) s.dirty = ids(b.dirty); if ('off' in b) s.off = ids(b.off);
      await store(env, s); return h.json({ ok: true });
    }
    if (parts[2] === 'clean' && id && m === 'POST') return clean(env, id);
    if (parts[2] === 'img' && id && m === 'PUT') {
      const b = await req.json().catch(() => null), it = await h.getItem(env, id);
      if (!it || !b || typeof b.data !== 'string' || !b.data.startsWith('data:image/')) return h.json({ error: 'bad' }, 400);
      const p = await h.normPhoto(env, b.data); if (!p) return h.json({ error: 'too_big' }, 413);
      const s = await load(env), old = s.img[id]; s.img[id] = { p, src: String(b.src || it.photo).slice(0, 60), m: meta(b.m) };
      await store(env, s); if (old) await h.dropPhoto(env, old.p); return h.json(s.img[id]);
    }
    if (parts[2] === 'img' && id && m === 'DELETE') { await forget(env, id, true); return h.json({ ok: true }); }
    return h.json({ error: 'not found' }, 404);
  }

  // เรียกตอนลบเสื้อผ้าออกจากตู้ เพื่อลบรูปตัดที่ค้างอยู่ด้วย
  async function forget(env, id, imgOnly) {
    const s = await load(env), im = s.img[id]; if (!im && (imgOnly || !(s.dirty.includes(id) || s.off.includes(id)))) return;
    delete s.img[id]; if (!imgOnly) { s.dirty = s.dirty.filter(x => x !== id); s.off = s.off.filter(x => x !== id); }
    await store(env, s); if (im) await h.dropPhoto(env, im.p);
  }
  return { api, forget };
}
