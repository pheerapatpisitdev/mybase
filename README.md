# ตู้เสื้อผ้า + บอต Telegram (wardrobe-bot)

ส่งรูปเสื้อเข้าบอต Telegram แล้วบันทึกลงตู้เสื้อผ้า มีหน้าเว็บดูตู้ บันทึกชุดประจำวัน และสรุปค่าใช้จ่าย
ทำงานบน Cloudflare บัญชี **BOYDEV** แผนฟรี

## 📁 ไฟล์ในโปรเจกต์
| ไฟล์ | คืออะไร |
|---|---|
| `src/worker.js` | โค้ดหลักบน Cloudflare Worker: รับข้อความจาก Telegram, ให้ AI อ่านรูป, API ของหน้าเว็บ, เสิร์ฟรูป |
| `public/index.html` | หน้าเว็บตู้เสื้อผ้า (ไฟล์เดียว) เก็บไว้ใน D1 แล้ว Worker เสิร์ฟที่ `/` |
| `schema.sql` | โครงสร้างฐานข้อมูล D1 ชื่อ `wardrobe` |
| `wrangler.toml` | ตั้งค่า Worker (ชื่อ, ฐานข้อมูล, AI) ไม่มีรหัสลับอยู่ในนี้ |
| `scripts/upload-page.mjs` | อัปโหลด `public/index.html` เข้า D1 |

## 🧩 ระบบทำงานยังไง
- 🤖 **บอต** → Telegram ส่งข้อความมาที่ `/tg` → Worker บันทึกรูปลง D1 → AI (Workers AI, Gemma 4) อ่านชื่อ หมวด ยี่ห้อ สี → ตอบสรุปกลับ
- 🔒 **เจ้าของบอต** คือคนแรกที่พิมพ์ `/start` หลังตั้งค่า คนอื่นใช้ไม่ได้
- 🌐 **หน้าเว็บ** เปิดจากลิงก์ที่บอตส่งให้ (พิมพ์ `/web`) ลิงก์มีรหัสส่วนตัว อย่าส่งต่อ
- 🖼️ **รูป** เก็บในตาราง `photos` ของ D1 เปิดดูที่ `/p/<id>`
- 🔎 **ค้นเว็บยืนยัน** ใช้ Tavily แบบไม่ต้องมี key (ฟรี มีจำกัดจำนวน) ถ้าอยากได้โควตามากขึ้น สมัคร key ฟรีที่ tavily.com (1,000 ครั้ง/เดือน ไม่ต้องใส่บัตร) แล้วตั้งเป็น secret ชื่อ `TAVILY_API_KEY` ใน Cloudflare จะยืนยันว่า "ตรง" ก็ต่อเมื่อหน้าเว็บที่เจอระบุทั้งยี่ห้อและรุ่น
- 🧠 **AI** ใช้โควตาฟรีรายวันของ Workers AI ไม่ต้องมี API key ถ้าเกินโควตา รูปยังถูกบันทึก แค่ AI ไม่กรอกให้

## 🔑 รหัสลับ (ไม่อยู่ในโค้ด)
- `TELEGRAM_BOT_TOKEN` ตั้งใน Cloudflare → Workers & Pages → wardrobe-bot → Settings → Variables and Secrets
- อย่า commit token หรือไฟล์ `.dev.vars` ขึ้น GitHub

## 🚀 แก้แล้ว deploy ใหม่
🔄 **Deploy อัตโนมัติ:** repo นี้เชื่อมกับ Cloudflare Workers Builds แล้ว push เข้า `main` เมื่อไหร่ บอตอัปเดตเอง (หน้าเว็บยังต้องรัน `npm run page`)

หรือ deploy เองจากเครื่อง:
```bash
npm install
npx wrangler login          # เลือกบัญชี BOYDEV
npm run deploy              # อัปโหลด src/worker.js
npm run page                # อัปโหลดหน้าเว็บ public/index.html (ถ้าแก้หน้า)
```
ติดตั้งครั้งแรกในบัญชีใหม่: สร้าง D1 `npx wrangler d1 create wardrobe` → ใส่ id ใน `wrangler.toml` → `npm run schema` → `npm run deploy` → `npm run page` → ตั้ง secret → เปิด `https://<worker>.workers.dev/setup` → พิมพ์ `/start` ในบอต

## 🛠️ ดูปัญหา
- `npm run logs` ดู log สด
- เปิด `/setup` อีกครั้งเพื่อผูก webhook ใหม่ (เช่น หลังเปลี่ยน token)
