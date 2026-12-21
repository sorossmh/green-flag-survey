/* =========================================================
   ตั้งค่าการเชื่อมต่อ Supabase
   1) Supabase → Project Settings → API (หรือ Data API)
   2) คัดลอก Project URL และ anon / publishable key มาใส่ด้านล่าง
   (anon key ออกแบบมาให้อยู่ฝั่งหน้าเว็บได้ — ฐานข้อมูลถูกล็อกด้วย RLS ให้ "เขียนได้อย่างเดียว อ่านไม่ได้")
   ถ้ายังไม่ใส่ เว็บจะทำงานได้ปกติในโหมดทดสอบ (ไม่บันทึกข้อมูลจริง)
   ========================================================= */
window.GF_CONFIG = {
  SUPABASE_URL: "https://qgohnunnpykvuszfbqdq.supabase.co",
  /* วาง Publishable key (ขึ้นต้น sb_publishable_) หรือ anon key แบบเก่า (ขึ้นต้น eyJ) ก็ได้ */
  SUPABASE_ANON_KEY: "sb_publishable_NLGfLtZkY1bXJo2CmnmPpA_-7zZ-4fC",
  TABLE: "green_flag_responses",

  PDPA_VERSION: "2026-12-v1",

  /* true = บังคับเขียนเหตุผลในหน้า 6 / false = ข้ามได้ */
  REQUIRE_REASON: false,

  /* สุ่มลำดับ 15 ข้อในหน้า 5 ต่อผู้ตอบหนึ่งคน (ลดอคติจากลำดับข้อ) */
  SHUFFLE_ATTRIBUTES: true
};
