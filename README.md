# บริษัทคุณ Green Flag แบบไหน? — Survey

เว็บแบบสำรวจ 7 หน้า (เปิด → เกริ่น → PDPA → Demographic → เลือก Green Flag 3 อันดับ → เล่าเหตุผล + อีเมล → ผลสัตว์)
เก็บข้อมูลลง **Supabase** และ deploy ด้วย **GitHub + Netlify**

```
public/            ← หน้าเว็บทั้งหมด (Netlify publish โฟลเดอร์นี้)
  index.html       ← ข้อความทุกหน้า + นโยบาย PDPA
  data.js          ← 15 attributes / 5 pillars / สัตว์ / ตัวเลือก dropdown / 77 จังหวัด
  companies.js     ← รายชื่อบริษัทสำหรับ autocomplete (เพิ่มได้เรื่อย ๆ)
  config.js        ← ใส่ Supabase URL + key ที่นี่
  app.js, style.css, assets/
  fonts/           ← DB Heavent (Regular/Medium/Bold) แปลงเป็น .woff2 ตัดเหลือเฉพาะอักษรไทย-อังกฤษ
supabase/schema.sql ← ตาราง + ความปลอดภัย + view วิเคราะห์
netlify.toml
```

## 1) ตั้งค่า Supabase (ครั้งเดียว)
1. สร้าง project ใหม่ที่ supabase.com (หรือใช้ project เดิมก็ได้)
2. **SQL Editor → New query** → วางไฟล์ `supabase/schema.sql` ทั้งไฟล์ → **Run**
3. **Project Settings → API** คัดลอก `Project URL` และ `anon public` key
4. เปิด `public/config.js` แล้ววางทั้ง 2 ค่า

> ฐานข้อมูลถูกล็อกไว้ว่า **หน้าเว็บส่งคำตอบได้อย่างเดียว อ่านกลับไม่ได้** (รวมถึงอีเมล) — ดูข้อมูลได้จาก dashboard ของ Supabase เท่านั้น
> ถ้ายังไม่ใส่ค่าใน config.js เว็บจะทำงานในโหมดทดสอบ (เล่นได้ แต่ไม่บันทึก)

## 2) Deploy
1. สร้าง repo ใหม่บน GitHub → อัปโหลดทุกไฟล์ในโฟลเดอร์นี้ (รวม `netlify.toml`)
2. Netlify → **Add new site → Import from GitHub** → เลือก repo → Deploy
   (Netlify อ่าน `netlify.toml` เองว่าให้ publish โฟลเดอร์ `public`)
3. ทดสอบเล่น 1 รอบ แล้วเช็กที่ Supabase → Table Editor → `green_flag_responses` ว่ามีแถวเข้ามา

## 3) ก่อนเปิดให้คนทั่วไปเล่น
- **นโยบาย PDPA** ใน `index.html` (หา `[ชื่อนิติบุคคลผู้ดำเนินการ]`) — แก้ข้อความในวงเล็บ `[ ]` ให้ครบ และให้ฝ่ายกฎหมายตรวจ
- **รูปแชร์ลิงก์ (LINE/Facebook)** — ใน `index.html` แก้ `og:image` เป็น URL เต็ม เช่น `https://ชื่อเว็บ.netlify.app/assets/og.jpg`
- ไม่ต้องเปลี่ยน `code` ของ attribute (A01–E03) หลังเริ่มเก็บข้อมูล — ข้อความ label แก้ได้

## หน้าจอ 2 แบบ
- **มือถือ**: การ์ดเดี่ยว จัดให้อยู่ใน 1 หน้าจอ (ทดสอบแล้วที่ 390×844, 360×740, 375×667)
- **คอมพิวเตอร์** (กว้าง ≥ 900px): การ์ด 2 ฝั่ง ซ้ายเป็นภาพ ขวาเป็นคำถาม / ตัวเลือก 15 ข้อขึ้นเป็นตาราง 3 คอลัมน์ / หน้าผลรูปอยู่ซ้าย ข้อมูลอยู่ขวา

## 4) ดูผล "ใครคืออันดับ 1"
ใน Supabase → **Table Editor** (หมวด Views) หรือ SQL Editor พิมพ์ `select * from ชื่อview;`

| View | ใช้ดูอะไร |
|---|---|
| `gf_pillar_leaderboard` | ★ อันดับบริษัทในแต่ละ pillar (สัตว์) |
| `gf_attribute_leaderboard` | ★ อันดับบริษัทในแต่ละเรื่องจาก 15 ข้อ |
| `gf_company_summary` | รายบริษัท: จำนวนคน, % ที่เลือกแต่ละ pillar เป็นอันดับ 1, สัตว์ประจำบริษัท |
| `gf_overall_attributes` | ภาพรวมทั้งประเทศ: เรื่องไหนคนไทยให้คุณค่ามากสุด |
| `gf_company_names_to_review` | ชื่อบริษัทที่พิมพ์ต่างกัน ไว้รวมชื่อก่อนสรุปผล |
| `gf_email_list` | อีเมลผู้ขอรับผล / รับข่าวสาร / ใช้จับรางวัล |

**วิธีคิดคะแนน:** อันดับ 1 = 3 แต้ม, อันดับ 2 = 2 แต้ม, อันดับ 3 = 1 แต้ม → จัดอันดับด้วย *คะแนนเฉลี่ยต่อผู้ตอบ* (บริษัทเล็ก/ใหญ่เทียบกันได้)
นับเฉพาะบริษัทที่มีผู้ตอบ **≥ 10 คน** (แก้ได้ที่ `min_n` ใน schema.sql แล้ว Run ใหม่)

ทุกแถวมี `option_order` (ลำดับ 15 ข้อที่ผู้ตอบเห็น — สุ่มต่อคน เพื่อลดอคติข้อบน ๆ ถูกเลือกบ่อย) ปิดการสุ่มได้ใน `config.js`

## 5) ปรับแต่งที่ทำบ่อย
- บังคับเขียนเหตุผลหน้า 6 → `config.js` ตั้ง `REQUIRE_REASON: true`
- เพิ่มบริษัทใน autocomplete → `companies.js` (รูปแบบ `"ชื่อที่แสดง | คำค้นอื่น"`)
- รวมชื่อบริษัทที่สะกดต่างกัน → ตัวอย่างคำสั่ง update อยู่ท้าย `schema.sql`
