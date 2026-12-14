# mYBase + บอต Telegram (repo: mybase · Worker: wardrobe-bot)

ส่งรูปของเข้าบอต Telegram แล้วบันทึกลงแอป แยก 3 กลุ่ม: เสื้อผ้า · อุปกรณ์ไฟฟ้า (มีช่องซีเรียลและวันหมดประกัน) · ของใช้ทั่วไป มีหน้าเว็บดูของ บันทึกลงตู้เสื้อผ้า มีหน้าเว็บดูตู้ บันทึกชุดประจำวัน และสรุปค่าใช้จ่าย
ทำงานบน Cloudflare บัญชี **BOYDEV** แผนฟรี

## 📁 ไฟล์ในโปรเจกต์
| ไฟล์ | คืออะไร |
|---|---|
| `src/worker.js` | โค้ดหลักบน Cloudflare Worker: รับข้อความจาก Telegram, ให้ AI อ่านรูป, API ของหน้าเว็บ, เสิร์ฟรูป |
| `public/index.html` | หน้าเว็บแอปเก็บของ (ไฟล์เดียว) รวมเข้าไปใน Worker ตอน deploy แล้วเสิร์ฟที่ `/` |
| `schema.sql` | โครงสร้างฐานข้อมูล D1 ชื่อ `wardrobe` |
| `wrangler.toml` | ตั้งค่า Worker (ชื่อ, ฐานข้อมูล, AI) ไม่มีรหัสลับอยู่ในนี้ |
| `scripts/upload-page.mjs` | (เลิกใช้แล้ว) เดิมอัปโหลดหน้าเว็บเข้า D1 ตอนนี้หน้าเว็บไปพร้อม push |

## 🧩 ระบบทำงานยังไง
- 🤖 **บอต** → Telegram ส่งข้อความมาที่ `/tg` → Worker บันทึกรูปลง D1 → AI (Workers AI, Gemma 4) อ่านชื่อ หมวด ยี่ห้อ สี → ตอบสรุปกลับ
- 🔒 **เจ้าของบอต** คือคนแรกที่พิมพ์ `/start` หลังตั้งค่า คนอื่นใช้ไม่ได้
- 🌐 **หน้าเว็บ** https://wardrobe-bot.pheerapatpisit.workers.dev เปิดดูได้แบบสาธารณะ ไม่ต้องใช้รหัส (เจ้าของเลือกเอง 13 ธ.ค.) ใครมีลิงก์ก็ดูและแก้ไขได้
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
```
ติดตั้งครั้งแรกในบัญชีใหม่: สร้าง D1 `npx wrangler d1 create wardrobe` → ใส่ id ใน `wrangler.toml` → `npm run schema` → `npm run deploy` → `npm run page` → ตั้ง secret → เปิด `https://<worker>.workers.dev/setup` → พิมพ์ `/start` ในบอต

## 🛠️ ดูปัญหา
- `npm run logs` ดู log สด
- เปิด `/setup` อีกครั้งเพื่อผูก webhook ใหม่ (เช่น หลังเปลี่ยน token)

## เพิ่มกลุ่มใหม่
แก้ `GROUPS` ที่ต้นไฟล์ `src/worker.js` และ `GROUPS` ใน `public/index.html` (ชื่อ ไอคอน หมวดย่อย) แล้ว push บอตกับหน้าเว็บจะมีกลุ่มใหม่เอง

## ใช้ Gemini (ไม่บังคับ)
ใส่ secret `GEMINI_API_KEY` (ขอฟรีที่ Google AI Studio) ใน Cloudflare > Workers > wardrobe-bot > Settings > Variables and Secrets
เมื่อมี key บอตจะใช้ Gemini (`gemini-3.8-flash`, เปลี่ยนได้ด้วยตัวแปร `GEMINI_MODEL`) อ่านรูปและจัดชุด ถ้า Gemini ใช้ไม่ได้หรือเกินโควตา จะกลับไปใช้ Workers AI อัตโนมัติ

## รายรับรายจ่าย
- เอาออกแล้วเมื่อ 14 ธ.ค. 2569 ตามที่เจ้าของขอ บอตไม่จดเงินและไม่อ่านสลิปแล้ว (ส่งสลิปมาจะไม่บันทึก) ข้อมูลเดิมลบแล้ว

## ขอชุดวันนี้ และรูปตอนใส่
- ปุ่ม "ขอชุดวันนี้" ในหน้าเสื้อผ้า: AI จับคู่ชุดจากตู้ มีสุ่มใหม่ และบันทึกเป็นชุดวันนี้
- ปุ่ม "ดูตอนใส่": สร้างรูปคนใส่ชุดด้วย Gemini รุ่นสร้างรูป (`gemini-3.1-flash-image`, เปลี่ยนได้ด้วย `GEMINI_IMAGE_MODEL`) ใช้เครดิต Gemini ทุกครั้งที่กด ไม่สร้างเองอัตโนมัติ
- รูปร่างและรูปตัวเอง: เมนู "รูปร่างและรูปของฉัน" หรือส่งรูปเข้าบอตพร้อมคำว่า `รูปผม` รูปเก็บใน D1 ส่งให้ Gemini เฉพาะตอนกดสร้างรูป
