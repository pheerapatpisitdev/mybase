// กฎจับคู่เสื้อกับกางเกงจากสีที่บันทึกไว้ ไม่ใช้ AI และไม่มี I/O จึงทดสอบได้ด้วย npm test
// f = ตระกูลสี, n = ชื่อที่แสดง, d = ความเข้ม (0 อ่อน 1 กลาง 2 เข้ม), a = สีเด่น
// ลำดับมีผล: ถ้าคำเริ่มที่ตำแหน่งเดียวกัน ตัวที่อยู่ก่อนชนะ (น้ำเงินกรมท่า ต้องเป็นกรมท่า ไม่ใช่น้ำเงิน)
const COLORS = [
  ['navy', 'กรมท่า', 2, 0, /น้ำเงินกรม|น้ำเงินเข้ม|กรมท่า|\bnavy\b|\bmidnight\b|\bdark blue\b/],
  ['indigo', 'คราม', 2, 0, /อินดิโก|คราม|\bindigo\b/],
  ['charcoal', 'เทาเข้ม', 2, 0, /เทาเข้ม|เทาดำ|ชาร์โคล|\bcharcoal\b|\b(?:dark|black) gr[ae]y\b/],
  ['white', 'ขาว', 0, 0, /ขาว|\bwhite\b/],
  ['cream', 'ครีม', 0, 0, /ขาวครีม|ออฟไวท์|ครีม|งาช้าง|\b(?:off[- ]white|cream|ivory|ecru)\b/],
  ['beige', 'เบจ', 0, 0, /เบจ|\b(?:beige|sand|stone)\b/],
  ['khaki', 'กากี', 1, 0, /กากี|\b(?:khaki|tan|camel)\b/],
  ['olive', 'เขียวขี้ม้า', 1, 0, /เขียวขี้ม้า|เขียวทหาร|\bolive\b/],
  ['brown', 'น้ำตาล', 2, 0, /น้ำตาล|\bbrown\b/],
  ['black', 'ดำ', 2, 0, /ดำ|\bblack\b/],
  ['lightgrey', 'เทาอ่อน', 0, 0, /เทาอ่อน|\blight gr[ae]y\b/],
  ['grey', 'เทา', 1, 0, /เทา|\bgr[ae]y\b/],
  ['sky', 'ฟ้า', 0, 0, /ฟ้า|\b(?:sky|light) blue\b/],
  ['blue', 'น้ำเงิน', 1, 0, /น้ำเงิน|\bblue\b/],
  ['burgundy', 'เลือดหมู', 2, 1, /เลือดหมู|\b(?:burgundy|maroon|wine)\b/],
  ['red', 'แดง', 1, 1, /แดง|\bred\b/], ['pink', 'ชมพู', 0, 1, /ชมพู|\bpink\b/], ['orange', 'ส้ม', 1, 1, /ส้ม|\borange\b/],
  ['yellow', 'เหลือง', 0, 1, /เหลือง|มัสตาร์ด|\b(?:yellow|mustard)\b/], ['green', 'เขียว', 1, 1, /เขียว|\bgreen\b/], ['purple', 'ม่วง', 1, 1, /ม่วง|\bpurple\b/],
];
// สีแรกที่เจอถือเป็นสีหลักของชิ้นนั้น
function find(text) {
  const s = String(text || '').toLowerCase().replace(/off[- ]white/g, 'cream'); let best = null, at = Infinity;
  for (const c of COLORS) { const i = s.search(c[4]); if (i >= 0 && i < at) { at = i; best = c; } }
  return best && { f: best[0], n: best[1], d: best[2], a: !!best[3] };
}
const BLUES = ['navy', 'indigo', 'blue', 'sky'];
export function colorOf(it) {
  const c = find(it.color) || find(it.name); if (!c) return null;
  return (it.cat === 'jeans' || /ยีนส์|เดนิม|denim/i.test(it.name || '')) && BLUES.includes(c.f) ? { ...c, f: 'denim', n: 'ยีนส์', d: 2 } : c;
}

const SPORT = /ออกกำลังกาย|กีฬา|running|training|workout|gym/i, SMART = /เชิ้ต|โปโล|oxford|polo shirt/i, SHORTS = /ขาสั้น|shorts/i;
const BAD = new Set(['navy+denim', 'indigo+denim', 'blue+denim', 'denim+navy', 'denim+indigo', 'denim+blue', 'navy+indigo', 'indigo+navy', 'navy+blue', 'blue+navy', 'blue+indigo', 'indigo+blue', 'black+navy', 'navy+black', 'black+brown', 'brown+black']);

// คืนเหตุผลสั้น ๆ ถ้าเข้ากัน หรือ '' ถ้าไม่เข้ากันหรือไม่รู้สี
export function matchWhy(t, b) {
  const T = colorOf(t), B = colorOf(b); if (!T || !B) return '';
  const tn = t.name || '', bn = b.name || '';
  if (SPORT.test(bn) && (t.cat === 'shirt' || SMART.test(tn))) return '';
  if (SPORT.test(tn) && b.cat !== 'jeans' && !SPORT.test(bn) && !SHORTS.test(bn)) return '';
  if (T.f === B.f) return T.f === 'black' ? 'ดำทั้งชุด ดูเรียบ' : '';
  if (T.a && B.a || BAD.has(T.f + '+' + B.f)) return '';
  const n = c => c.f === 'denim' ? 'ยีนส์' : 'สี' + c.n, pair = `${n(T)}กับ${n(B)} `;
  if (T.a) return pair + 'เสื้อเด่น กางเกงคุมโทน';
  if (B.a) return pair + 'กางเกงเด่น เสื้อคุมโทน';
  return pair + (T.d < B.d ? 'ล่างเข้มกว่า ตัดกันพอดี' : T.d > B.d ? 'บนเข้มกว่า ตัดกันพอดี' : 'โทนใกล้กัน ดูเรียบ');
}

// ทุกคู่ที่เข้ากัน: { 'idเสื้อ|idกางเกง': เหตุผล }
export function matchPairs(items) {
  const on = cats => items.filter(i => i && i.id && cats.includes(i.cat)), out = {};
  const bots = on(['bottom', 'jeans']);
  for (const t of on(['top', 'shirt', 'outer'])) for (const b of bots) { const w = matchWhy(t, b); if (w) out[t.id + '|' + b.id] = w; }
  return out;
}
