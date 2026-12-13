// Pure text parsing for the bot (captions, prices, income/expense lines, slip dates). No I/O, so it can be tested with: npm test
export const S2 = v => (v == null || v === 'null') ? '' : String(v).trim();

const LABELS = { 'ยี่ห้อ': 'brand', 'แบรนด์': 'brand', 'รุ่น': 'model', 'สี': 'color', 'ร้าน': 'store', 'ชื่อ': 'name', 'ผ้า': 'material', 'โน้ต': 'note' };
// A label counts only at the start of a word and with a space or colon after it, so ผ้าเช็ดตัว or ร้านอาหาร are not labels.
// สี may touch its value (สีดำ), but not a tone mark (สี่ = four).
const LABEL_RE = new RegExp(`(?:^|(?<=[\\s,]))(?:(${Object.keys(LABELS).join('|')})(?:\\s*[:：]\\s*|\\s+)|(สี)(?=[^\\s\\u0E48-\\u0E4B:：]))`, 'g');
const KEEP_NUM = new Set(['model', 'name', 'note']); // these may end in a number (รุ่น 501); the others give a trailing number back as the price
// Reads "label value" pairs into it. A value ends at the next label, a comma, a new line, or ราคา/฿. Returns the text that is left.
function takeLabels(rest, it) {
  const ms = [...rest.matchAll(LABEL_RE)];
  if (!ms.length) return rest;
  let out = rest.slice(0, ms[0].index);
  ms.forEach((m, i) => {
    let seg = rest.slice(m.index + m[0].length, i + 1 < ms.length ? ms[i + 1].index : rest.length), tail = '';
    const cut = seg.search(/[,\n]|\s(?:ราคา|฿)/); if (cut >= 0) { tail = seg.slice(cut); seg = seg.slice(0, cut); }
    const f = LABELS[m[1] || m[2]];
    if (!KEEP_NUM.has(f)) { const n = /(?:^|\s+)(\d[\d,]*(?:\.\d+)?\s*(?:บาท|฿|thb)?)\s*$/i.exec(seg); if (n && n.index > 0) { tail = ' ' + n[1] + tail; seg = seg.slice(0, n.index); } }
    seg = seg.trim();
    if (seg) it[f] = seg.slice(0, 80); else out += ' ' + m[0];
    out += ' ' + tail;
  });
  return out;
}
export function parseCaption(t, it) {
  t = (t || '').trim(); if (!t) return '';
  let rest = t;
  const used = /(?:มือสอง|มือ\s*2|second\s*hand|used)(?:\s*(\d{1,2})(?:\s*\/\s*10)?(?![\d,.]))?/i.exec(rest); if (used) { it.hand = 'used'; if (used[1]) it.cond = Math.min(10, Math.max(1, +used[1])); rest = rest.replace(used[0], ' '); }
  const cond = /(?:สภาพ|cond(?:ition)?)\s*(\d{1,2})(?:\s*\/\s*10)?/i.exec(rest); if (cond) { it.cond = Math.min(10, Math.max(1, +cond[1])); rest = rest.replace(cond[0], ' '); }
  if (/มือหนึ่ง|มือ\s*1|(?<![ก-๙])ใหม่(?![ก-๙])/.test(rest)) it.hand = 'new';
  const war = /(?:ประกัน|warranty)\s*(?:ถึง|หมด|หมดอายุ)?\s*[:：]?\s*(\d{4}-\d{2}-\d{2})/i.exec(rest); if (war) { it.warranty = war[1]; rest = rest.replace(war[0], ' '); }
  const sn = /(?:ซีเรียล|serial|s\/n)\s*(?:no\.?|number)?\s*[:：]?\s*([A-Za-z0-9][A-Za-z0-9\-]{2,40})/i.exec(rest); if (sn) { it.serial = sn[1]; rest = rest.replace(sn[0], ' '); }
  const d = /(\d{4}-\d{2}-\d{2})/.exec(rest); if (d) { it.date = d[1]; rest = rest.replace(d[0], ' '); }
  rest = takeLabels(rest, it);
  const price = textPrice(rest); if (price) { it.price = price.v; rest = rest.slice(0, price.i) + ' ' + rest.slice(price.i + price.raw.length); }
  return rest.replace(/\s+/g, ' ').trim();
}

// price = the last number in the text that isn't a size/spec (55 นิ้ว, 256GB, 5000mAh ...)
export function textPrice(t) {
  const UNIT = /^\s*(?:นิ้ว|inch|in\b|"|gb|tb|mb|mah|w\b|วัตต์|v\b|hz|ml|l\b|ลิตร|cm|ซม|mm|มม|kg|กก|g\b|กรัม|ชิ้น|ตัว|คู่|อัน|เครื่อง|ปี|เดือน|k\b|mp|core|นาที|ชม|x(?=\s*\d))/i;
  let best = null;
  for (const m of t.matchAll(/(?:฿|ราคา\s*)?(\d[\d,]*(?:\.\d+)?)(\s*(?:บาท|฿|thb|\.-)?)/gi)) {
    const after = t.slice(m.index + m[0].length);
    const marked = /฿|ราคา|บาท|thb|\.-/i.test(m[0]);
    if (!marked && UNIT.test(after)) continue;
    if (!marked && /[a-z\-]$/i.test(t.slice(0, m.index))) continue;
    if (!marked && /(?:สภาพ|มือ)\s*$/.test(t.slice(0, m.index))) continue; // part of a model code like A55 or XM-5
    const v = parseFloat(m[1].replace(/,/g, '')); if (!(v > 0)) continue;
    if (marked) return { v, raw: m[0], i: m.index };
    best = { v, raw: m[0], i: m.index };
  }
  return best;
}

export const ITEM_LABEL = /^(?:ยี่ห้อ|แบรนด์|รุ่น|สี\s|ร้าน|ชื่อ|ผ้า|โน้ต|ซีเรียล|serial|s\/n|ประกัน|มือ|สภาพ|ราคา|used|second)/i;
export function parseMoney(t) {
  t = String(t || '').trim(); if (!t || t.startsWith('/')) return null;
  let type = null, date = '';
  const pre = /^(รายรับ|รับเงิน|รับ|ได้เงิน|\+|รายจ่าย|จ่ายเงิน|จ่าย|-)(?=\s|\d|฿)\s*/.exec(t);
  if (pre) { type = /รับ|ได้เงิน|\+/.test(pre[1]) ? 'income' : 'expense'; t = t.slice(pre[0].length); }
  const d = /(\d{4}-\d{2}-\d{2})/.exec(t); if (d) { date = d[1]; t = t.replace(d[0], ' '); }
  if (/เมื่อวาน/.test(t)) { date = new Date(Date.now() + 7 * 3600e3 - 864e5).toISOString().slice(0, 10); t = t.replace('เมื่อวาน', ' '); }
  // amount = the number marked with บาท/฿, otherwise the last number in the line ("กาแฟ 2 แก้ว 120" → 120)
  const all = [...t.matchAll(/(฿\s*)?(\d[\d,]*(?:\.\d+)?)\s*(บาท|฿|thb)?/gi)];
  if (!all.length) return null;
  const m = all.find(x => x[1] || x[3]) || all[all.length - 1];
  const amount = parseFloat(m[2].replace(/,/g, ''));
  if (!(amount > 0) || amount > 1e8) return null;
  const note = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim().slice(0, 120);
  return { type, amount, date, note, explicit: !!pre };
}
export const noAcct = s => String(s || '').replace(/[xX*•\d][xX*•\d\- ]{5,}[xX*•\d]/g, ' ').replace(/\s+/g, ' ').trim();
// Many Thai bank refs embed the transaction date: SCB 20261211..., KBank 016 + day-of-year + HHMMSS + letters, TrueMoney AAA + YYMMDDHHMM
export function refDate(ref, nowTs) {
  ref = String(ref || ''); const now = new Date(nowTs + 7 * 3600e3), ok = (y, mo, d, hh = 0, mi = 0) => mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && hh < 24 && mi < 60;
  const fmt = (y, mo, d) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let m = /^(20\d{2})(\d{2})(\d{2})/.exec(ref);
  if (m && ok(+m[1], +m[2], +m[3])) return { date: fmt(+m[1], +m[2], +m[3]), time: '' };
  m = /^0\d{2}(\d{3})(\d{2})(\d{2})\d{2}[A-Z]/.exec(ref);
  if (m && +m[1] >= 1 && +m[1] <= 366 && ok(1, 1, 1, +m[2], +m[3])) {
    let y = now.getUTCFullYear(); const doy = Math.floor((Date.UTC(y, now.getUTCMonth(), now.getUTCDate()) - Date.UTC(y, 0, 1)) / 864e5) + 1;
    if (+m[1] > doy) y--;
    const d = new Date(Date.UTC(y, 0, 1) + (+m[1] - 1) * 864e5);
    return { date: d.toISOString().slice(0, 10), time: `${m[2]}:${m[3]}` };
  }
  m = /^[A-Z]{2,5}(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(ref);
  if (m && ok(2000 + +m[1], +m[2], +m[3], +m[4], +m[5])) return { date: fmt(2000 + +m[1], +m[2], +m[3]), time: `${m[4]}:${m[5]}` };
  return null;
}
// date/time of a slip: the ref date wins, then the date read from the slip; never later than when the photo was sent
export function slipWhen(r, nowTs) {
  nowTs = nowTs || Date.now();
  const rt = S2(r.slip_time), t0 = /^\d{1,2}:\d{2}$/.test(rt) ? rt.padStart(5, '0') : '';
  const future = (d, t) => Date.parse(`${d}T${t || '00:00'}:00+07:00`) > nowTs + 10 * 60e3;
  const rd = refDate(r.ref, nowTs);
  if (rd && !future(rd.date, rd.time || t0)) return { date: rd.date, time: rd.time || t0, from: 'ref' };
  const d = normDate(r.slip_date);
  if (d && !future(d, t0)) return { date: d, time: t0, from: 'slip' };
  return { date: new Date(nowTs + 7 * 3600e3).toISOString().slice(0, 10), time: '', from: 'sent' };
}
export function normDate(v) {
  const m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(S2(v)); if (!m) return '';
  let y = +m[1]; if (y > 2400) y -= 543;
  const ds = `${y}-${String(+m[2]).padStart(2, '0')}-${String(+m[3]).padStart(2, '0')}`;
  const t = Date.parse(ds + 'T00:00:00Z'); if (!t || Math.abs(t - Date.now()) > 400 * 864e5) return '';
  return ds;
}
