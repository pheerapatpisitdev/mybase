// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCaption, textPrice, parseMoney, refDate, slipWhen, normDate, noAcct, ITEM_LABEL } from '../src/parse.js';

const cap = t => { const it = {}; const rest = parseCaption(t, it); return { it, rest }; };
const at = s => Date.parse(s + '+07:00'); // a moment in Thai time

test('caption: the example from /help', () => {
  const { it, rest } = cap('590 Uniqlo มือสอง สภาพ 8');
  assert.equal(it.price, 590); assert.equal(it.hand, 'used'); assert.equal(it.cond, 8); assert.equal(rest, 'Uniqlo');
});
test('caption: price is the last number, not a model number', () => {
  assert.equal(cap('iPhone 15 Pro 32900').it.price, 32900);
  assert.equal(cap('ทีวี Samsung 55 นิ้ว 15900').it.price, 15900);
  assert.equal(cap('Sony WH-1000XM5 9,990 บาท').it.price, 9990);
});
test('caption: a size alone is not a price', () => {
  assert.equal(cap('ทีวี 55 นิ้ว').it.price, undefined);
  assert.equal(cap('SSD 512GB').it.price, undefined);
});
test('caption: a number before a brand starting with x is still a price', () => {
  assert.equal(cap('5900 Xiaomi').it.price, 5900);
  assert.equal(cap('กรอบรูป 30x40 250').it.price, 250);
});
test('caption: a word that only starts with a label is not a label', () => {
  const a = cap('ผ้าเช็ดตัว Muji 290');
  assert.equal(a.it.material, undefined); assert.equal(a.it.price, 290); assert.equal(a.rest, 'ผ้าเช็ดตัว Muji');
  const b = cap('ร้านอาหาร 350');
  assert.equal(b.it.store, undefined); assert.equal(b.it.price, 350);
  assert.equal(cap('โต๊ะสี่เหลี่ยม 900').it.color, undefined);
});
test('caption: several labels in one line, price at the end', () => {
  const { it, rest } = cap('ยี่ห้อ Uniqlo สี ดำ 590');
  assert.equal(it.brand, 'Uniqlo'); assert.equal(it.color, 'ดำ'); assert.equal(it.price, 590); assert.equal(rest, '');
});
test('caption: single labels, as typed to edit the last item', () => {
  assert.equal(cap("ยี่ห้อ Levi's").it.brand, "Levi's");
  assert.equal(cap('สี น้ำเงิน').it.color, 'น้ำเงิน');
  assert.equal(cap('สีดำ').it.color, 'ดำ');
  assert.equal(cap('ร้าน ตลาดนัด').it.store, 'ตลาดนัด');
  assert.equal(cap('ชื่อ ยีนส์ตัวโปรด').it.name, 'ยีนส์ตัวโปรด');
  assert.equal(cap('ยี่ห้อ: Nike, สี: ขาว').it.color, 'ขาว');
});
test('caption: a model may be a number and is not taken as the price', () => {
  const a = cap('รุ่น 501');
  assert.equal(a.it.model, '501'); assert.equal(a.it.price, undefined);
  const b = cap('รุ่น 501 ราคา 1200');
  assert.equal(b.it.model, '501'); assert.equal(b.it.price, 1200);
});
test('caption: serial, warranty, date, condition', () => {
  const { it } = cap('ซีเรียล ABC123 ประกัน 2027-06-30 2026-12-01 มือสอง 8 12000');
  assert.equal(it.serial, 'ABC123'); assert.equal(it.warranty, '2027-06-30'); assert.equal(it.date, '2026-12-01');
  assert.equal(it.hand, 'used'); assert.equal(it.cond, 8); assert.equal(it.price, 12000);
});
test('caption: ใหม่ inside another word does not mean new', () => {
  assert.equal(cap('เสื้อเชียงใหม่ 200').it.hand, undefined);
  assert.equal(cap('ใหม่').it.hand, 'new');
  assert.equal(cap('มือหนึ่ง').it.hand, 'new');
});
test('caption: a lone number is a price', () => { assert.equal(cap('590').it.price, 590); });

test('textPrice: marked price wins', () => {
  assert.equal(textPrice('ราคา 1500 รุ่น 2024').v, 1500);
  assert.equal(textPrice('หูฟัง A55'), null);
});

test('money: plain expense, income, date words', () => {
  assert.deepEqual(parseMoney('กาแฟ 60'), { type: null, amount: 60, date: '', note: 'กาแฟ', explicit: false });
  const inc = parseMoney('รับ เงินเดือน 30000');
  assert.equal(inc.type, 'income'); assert.equal(inc.amount, 30000); assert.equal(inc.note, 'เงินเดือน'); assert.equal(inc.explicit, true);
  assert.equal(parseMoney('จ่าย ค่าไฟ 1,250.50').amount, 1250.5);
  assert.equal(parseMoney('ค่าไฟ 1250 2026-12-01').date, '2026-12-01');
  assert.match(parseMoney('ค่าไฟ 1250 เมื่อวาน').date, /^\d{4}-\d{2}-\d{2}$/);
});
test('money: amount is the marked number, otherwise the last one', () => {
  assert.equal(parseMoney('กาแฟ 2 แก้ว 120').amount, 120);
  assert.equal(parseMoney('120 บาท กาแฟ 2 แก้ว').amount, 120);
});
test('money: not money', () => {
  assert.equal(parseMoney('สวัสดี'), null); assert.equal(parseMoney('/money'), null); assert.equal(parseMoney(''), null);
});
test('ITEM_LABEL: item edits are not read as expenses', () => {
  for (const t of ['รุ่น 501', "ยี่ห้อ Levi's", 'สี น้ำเงิน', 'มือสอง 8', 'ประกัน 2027-06-30', 'ราคา 590']) assert.ok(ITEM_LABEL.test(t), t);
  assert.ok(!ITEM_LABEL.test('กาแฟ 60'));
});

test('refDate: SCB, KBank and TrueMoney style references', () => {
  const now = at('2026-12-14T12:00:00');
  assert.deepEqual(refDate('202612110ABCdef', now), { date: '2026-12-11', time: '' });
  assert.deepEqual(refDate('016345143012APP01234', now), { date: '2026-12-11', time: '14:30' }); // day 345 of 2026
  assert.deepEqual(refDate('016360101500BOR05678', now), { date: '2025-12-26', time: '10:15' }); // day 360 is after today, so last year
  assert.deepEqual(refDate('TMN2612110930XYZ', now), { date: '2026-12-11', time: '09:30' });
  assert.equal(refDate('ABC', now), null); assert.equal(refDate(null, now), null);
});
test('slipWhen: reference date first, then the slip, never after the photo was sent', () => {
  const now = at('2026-12-14T12:00:00');
  assert.deepEqual(slipWhen({ ref: '20261211xyz', slip_date: '2026-12-10', slip_time: '9:05' }, now), { date: '2026-12-11', time: '09:05', from: 'ref' });
  assert.deepEqual(slipWhen({ ref: 'ABC', slip_date: '2026-12-10', slip_time: '18:30' }, now), { date: '2026-12-10', time: '18:30', from: 'slip' });
  assert.deepEqual(slipWhen({ ref: '20261220xyz', slip_date: '2026-12-25' }, now), { date: '2026-12-14', time: '', from: 'sent' });
  assert.deepEqual(slipWhen({}, now), { date: '2026-12-14', time: '', from: 'sent' });
});
test('normDate: Buddhist years, and far-off dates are refused', () => {
  const y = new Date().getUTCFullYear();
  assert.equal(normDate(`${y + 543}-01-05`), `${y}-01-05`);
  assert.equal(normDate(`${y}-1-5`), `${y}-01-05`);
  assert.equal(normDate('1999-01-01'), ''); assert.equal(normDate('ไม่ชัด'), ''); assert.equal(normDate(null), '');
});
test('noAcct: account-like numbers are removed', () => {
  assert.equal(noAcct('นาย สมชาย xxx-x-x1234-x'), 'นาย สมชาย');
  assert.equal(noAcct('ร้านกาแฟ'), 'ร้านกาแฟ');
});
