import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorOf, matchWhy, matchPairs } from '../src/match.js';

const top = (color, name = 'เสื้อยืด', cat = 'top') => ({ id: 't-' + color, cat, name, color });
const bot = (color, name = 'กางเกงขายาว', cat = 'bottom') => ({ id: 'b-' + color, cat, name, color });
const jeans = (color = 'Indigo') => bot(color, 'กางเกงยีนส์', 'jeans');
const ok = (t, b) => assert.ok(matchWhy(t, b), `${t.name} ${t.color} + ${b.name} ${b.color} should match`);
const no = (t, b) => assert.equal(matchWhy(t, b), '', `${t.name} ${t.color} + ${b.name} ${b.color} should not match`);

test('colour words used in the real wardrobe', () => {
  const want = { 'ขาว': 'white', 'Dark Gray': 'charcoal', 'เทาดำ': 'charcoal', 'สีเทาเข้ม/สีดำฟอก': 'charcoal', 'ครีม': 'cream', 'ครีม/เบจ': 'cream', 'สีดำ': 'black', 'Indigo': 'indigo', 'น้ำเงินเข้ม (Indigo)': 'navy', 'น้ำเงินเข้มอินดิโก้': 'navy', 'น้ำเงินกรมท่า': 'navy', 'สีกรมท่า': 'navy', 'น้ำเงิน': 'blue', 'ลายทางสีฟ้า': 'sky', 'ขาว-น้ำเงิน': 'white', 'เขียว': 'green', 'น้ำตาล': 'brown', 'น้ำเงิน, กากี, น้ำตาล, ดำ': 'blue' };
  for (const [c, f] of Object.entries(want)) assert.equal(colorOf(top(c)).f, f, c);
  assert.equal(colorOf(bot('น้ำเงินเข้ม (Indigo)', 'กางเกงยีนส์', 'jeans')).f, 'denim');
  assert.equal(colorOf(top('น้ำเงินเดนิม', 'เสื้อเชิ้ตยีนส์แขนยาว', 'shirt')).f, 'denim');
});
test('colour falls back to the name, and stays unknown when nothing says', () => {
  assert.equal(colorOf(top('', 'เสื้อเชิ้ต Oxford สีขาว')).f, 'white');
  assert.equal(colorOf(top('', 'AE Boxy Fit Layered Graphic T-Shirt')), null); // "red" inside Layered
  assert.equal(colorOf(top(null, null)), null);
  assert.equal(colorOf(top('ลายสก๊อต')), null);
});
test('pairs that go together', () => {
  ok(top('ขาว'), jeans()); ok(top('ขาว'), bot('Dark Gray')); ok(top('เขียว'), bot('ครีม')); ok(top('ดำ'), jeans());
  ok(top('ดำ'), bot('ขาว')); ok(top('ดำ'), bot('เทาดำ')); ok(top('ฟ้า'), jeans()); ok(top('กรมท่า'), bot('ครีม')); ok(top('ดำ'), bot('ดำ')); ok(top('ขาว'), bot('ครีม'));
});
test('pairs that do not', () => {
  no(top('กรมท่า'), jeans()); no(top('น้ำเงินเดนิม', 'เสื้อเชิ้ตยีนส์', 'shirt'), jeans()); no(top('แดง'), bot('เขียว'));
  no(top('ขาว'), bot('ขาว')); no(top('ดำ'), bot('กรมท่า')); no(top('น้ำตาล'), bot('ดำ')); no(top(''), jeans());
});
test('sportswear stays with casual pieces', () => {
  const shorts = bot('สีดำ', 'กางเกงขาสั้น adidas Adi365 Running'), gym = top('ดำ', 'เสื้อยืดออกกำลังกาย adidas');
  no(top('ขาว', 'เสื้อเชิ้ต Oxford', 'shirt'), shorts); no(top('ครีม', 'เสื้อโปโลแขนสั้น'), shorts); ok(top('ขาว'), shorts);
  no(gym, bot('ครีม', 'กางเกงขายาว Trousers')); ok(gym, bot('ขาว', 'กางเกงขาสั้น')); ok(gym, jeans());
});
test('matchPairs: keyed top|bottom, only clothes on the wheels', () => {
  const t = top('ขาว'), b = jeans(), p = matchPairs([t, b, { id: 'x', cat: 'shoes', color: 'ขาว' }, { id: 'y', cat: 'tools' }, null]);
  assert.deepEqual(Object.keys(p), [t.id + '|' + b.id]); assert.match(p[t.id + '|' + b.id], /ขาว/);
});
