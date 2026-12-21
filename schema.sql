-- =====================================================================
--  Green Flag Company Survey — Supabase schema
--  วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run
-- =====================================================================

-- ---------- 1) ตารางเก็บคำตอบ ----------
create table if not exists public.green_flag_responses (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  started_at       timestamptz,
  session_id       text unique,

  -- หน้า 4 demographic
  nickname         text check (char_length(nickname) <= 30),
  age_range        text not null,
  org_type         text not null,
  job_field        text not null,
  job_field_other  text check (char_length(job_field_other) <= 60),
  job_level        text not null,
  company_name     text not null check (char_length(company_name) between 2 and 100),
  company_listed   boolean not null default false,       -- true = เลือกจากรายชื่อ autocomplete
  company_key      text generated always as (lower(regexp_replace(company_name, '\s+', '', 'g'))) stored,
  tenure           text not null,
  location         text not null,
  company_size     text not null,

  -- หน้า 5 อันดับ Green Flag (รหัส attribute เช่น A01) + pillar
  tier1            text not null,
  tier2            text not null,
  tier3            text not null,
  tier1_pillar     text not null,
  tier2_pillar     text not null,
  tier3_pillar     text not null,
  result_animal    text not null,

  -- หน้า 6
  reason_text      text check (char_length(reason_text) <= 800),
  friend_text      text check (char_length(friend_text) <= 500),
  email            text check (char_length(email) <= 120),
  opt_report       boolean not null default false,
  opt_news         boolean not null default false,

  -- PDPA
  pdpa_consent     boolean not null,
  pdpa_version     text,
  option_order     text,          -- ลำดับ 15 ข้อที่ผู้ตอบเห็น (ใช้ตรวจอคติจากลำดับ)

  constraint tiers_distinct check (tier1 <> tier2 and tier1 <> tier3 and tier2 <> tier3),
  constraint tiers_valid check (
    tier1 in ('A01','A02','A03','B01','B02','B03','C01','C02','C03','D01','D02','D03','E01','E02','E03') and
    tier2 in ('A01','A02','A03','B01','B02','B03','C01','C02','C03','D01','D02','D03','E01','E02','E03') and
    tier3 in ('A01','A02','A03','B01','B02','B03','C01','C02','C03','D01','D02','D03','E01','E02','E03'))
);

create index if not exists gfr_company_key_idx on public.green_flag_responses (company_key);
create index if not exists gfr_created_idx on public.green_flag_responses (created_at);

-- ---------- 2) ความปลอดภัย: หน้าเว็บ "เขียนได้อย่างเดียว อ่านไม่ได้" ----------
alter table public.green_flag_responses enable row level security;

revoke all on public.green_flag_responses from anon, authenticated;
grant insert on public.green_flag_responses to anon;

drop policy if exists "anon can insert with consent" on public.green_flag_responses;
create policy "anon can insert with consent"
  on public.green_flag_responses for insert to anon
  with check (pdpa_consent = true);
-- ไม่มี policy select → anon อ่านข้อมูลไม่ได้ (รวมถึงอีเมล)
-- ดูข้อมูลได้จาก Table Editor / SQL Editor ใน dashboard เท่านั้น


-- ---------- 3) ตารางอ้างอิง attribute / pillar / สัตว์ ----------
create table if not exists public.green_flag_attributes (
  code text primary key, pillar text not null, label text not null
);
create table if not exists public.green_flag_pillars (
  pillar text primary key, name text not null, animal text not null
);
insert into public.green_flag_pillars values
  ('COMP','ค่าตอบแทนและสวัสดิการ','หมี'),
  ('BAL','สมดุลและวิธีทำงาน','คาปิบารา'),
  ('PEOPLE','ผู้คนและวัฒนธรรม','แกะ'),
  ('GROWTH','การเติบโต','เพนกวิน'),
  ('MEANING','ความหมายและความภูมิใจ','ผึ้ง')
on conflict (pillar) do update set name = excluded.name, animal = excluded.animal;
insert into public.green_flag_attributes values
  ('A01','COMP','เงินเดือนสมน้ำสมเนื้อ'),
  ('A02','COMP','สวัสดิการดี ดูแลถึงครอบครัว'),
  ('A03','COMP','งานมั่นคง'),
  ('B01','BAL','เลิกงานแล้วมีชีวิต'),
  ('B02','BAL','ยืดหยุ่น ทำงานแบบที่ถนัด'),
  ('B03','BAL','ระบบดี เครื่องมือพร้อม'),
  ('C01','PEOPLE','ทีมดี เป็นตัวเองได้'),
  ('C02','PEOPLE','หัวหน้าดี'),
  ('C03','PEOPLE','ทำดีแล้วมีคนเห็น'),
  ('D01','GROWTH','มีทางให้เติบโต'),
  ('D02','GROWTH','ได้เรียนรู้ตลอด'),
  ('D03','GROWTH','งานท้าทาย ได้คิดเอง'),
  ('E01','MEANING','งานมีความหมาย'),
  ('E02','MEANING','คุณค่าตรงกัน'),
  ('E03','MEANING','ภูมิใจในบริษัท')
on conflict (code) do update set pillar = excluded.pillar, label = excluded.label;

alter table public.green_flag_attributes enable row level security;
alter table public.green_flag_pillars enable row level security;
revoke all on public.green_flag_attributes, public.green_flag_pillars from anon, authenticated;


-- =====================================================================
--  4) VIEWS สำหรับวิเคราะห์ (เปิดดูใน Table Editor หรือ select * from ...)
--  คะแนนถ่วงน้ำหนัก: อันดับ 1 = 3 แต้ม, อันดับ 2 = 2 แต้ม, อันดับ 3 = 1 แต้ม
--  ปรับ "จำนวนผู้ตอบขั้นต่ำ" ได้ที่ min_n ด้านล่าง (ค่าเริ่มต้น 10 คน)
-- =====================================================================

-- 4.1 แตกคำตอบเป็นแถว (1 คน = 3 แถว)
create or replace view public.gf_votes with (security_invoker = true) as
select r.id, r.company_key, r.company_name, 1 as tier, r.tier1 as code, r.tier1_pillar as pillar, 3 as points from public.green_flag_responses r
union all
select r.id, r.company_key, r.company_name, 2, r.tier2, r.tier2_pillar, 2 from public.green_flag_responses r
union all
select r.id, r.company_key, r.company_name, 3, r.tier3, r.tier3_pillar, 1 from public.green_flag_responses r;

-- 4.2 สรุปรายบริษัท: จำนวนผู้ตอบ + % ที่เลือกแต่ละ pillar เป็นอันดับ 1 + คะแนนถ่วงน้ำหนัก + สัตว์ประจำบริษัท
create or replace view public.gf_company_summary with (security_invoker = true) as
with names as (   -- ใช้ชื่อที่พบบ่อยที่สุดเป็นชื่อแสดง
  select distinct on (company_key) company_key, company_name
  from (select company_key, company_name, count(*) c from public.green_flag_responses group by 1,2) x
  order by company_key, c desc
),
base as (
  select company_key, count(*) as n,
    count(*) filter (where tier1_pillar='COMP')    as t1_comp,
    count(*) filter (where tier1_pillar='BAL')     as t1_bal,
    count(*) filter (where tier1_pillar='PEOPLE')  as t1_people,
    count(*) filter (where tier1_pillar='GROWTH')  as t1_growth,
    count(*) filter (where tier1_pillar='MEANING') as t1_meaning
  from public.green_flag_responses group by company_key
),
pts as (
  select company_key,
    sum(points) filter (where pillar='COMP')    as pts_comp,
    sum(points) filter (where pillar='BAL')     as pts_bal,
    sum(points) filter (where pillar='PEOPLE')  as pts_people,
    sum(points) filter (where pillar='GROWTH')  as pts_growth,
    sum(points) filter (where pillar='MEANING') as pts_meaning
  from public.gf_votes group by company_key
)
select nm.company_name, b.n,
  round(100.0*b.t1_comp/b.n,1)    as pct_t1_comp,
  round(100.0*b.t1_bal/b.n,1)     as pct_t1_bal,
  round(100.0*b.t1_people/b.n,1)  as pct_t1_people,
  round(100.0*b.t1_growth/b.n,1)  as pct_t1_growth,
  round(100.0*b.t1_meaning/b.n,1) as pct_t1_meaning,
  coalesce(p.pts_comp,0) as pts_comp, coalesce(p.pts_bal,0) as pts_bal, coalesce(p.pts_people,0) as pts_people,
  coalesce(p.pts_growth,0) as pts_growth, coalesce(p.pts_meaning,0) as pts_meaning,
  (select pl.animal from public.green_flag_pillars pl
     order by case pl.pillar when 'COMP' then b.t1_comp when 'BAL' then b.t1_bal when 'PEOPLE' then b.t1_people
                             when 'GROWTH' then b.t1_growth else b.t1_meaning end desc limit 1) as company_animal,
  b.company_key
from base b join names nm using (company_key) left join pts p using (company_key)
order by b.n desc;

-- 4.3 ★ ใครคืออันดับ 1 ในแต่ละ pillar (เรียงตาม "คะแนนเฉลี่ยต่อผู้ตอบ" → เทียบบริษัทเล็ก/ใหญ่ได้แฟร์)
create or replace view public.gf_pillar_leaderboard with (security_invoker = true) as
with params as (select 10 as min_n),
co as (select company_key, count(*) n from public.green_flag_responses group by 1),
s as (
  select v.company_key, v.pillar, sum(v.points) pts, count(*) filter (where v.tier=1) t1
  from public.gf_votes v group by 1,2
)
select pl.name as pillar_name, pl.animal,
  rank() over (partition by s.pillar order by s.pts::numeric/co.n desc, co.n desc) as rank,
  cs.company_name, co.n as respondents,
  round(s.pts::numeric/co.n, 2) as avg_points,          -- ต่อ pillar สูงสุด 6.00 (ถ้าทุกคนเลือกทั้ง 3 อันดับใน pillar นี้)
  round(100.0*s.t1/co.n, 1)     as pct_ranked_first
from s join co using (company_key) join public.green_flag_pillars pl on pl.pillar = s.pillar
join public.gf_company_summary cs using (company_key), params
where co.n >= params.min_n
order by pl.pillar, rank;

-- 4.4 ★ ใครคืออันดับ 1 ในแต่ละ attribute (15 เรื่อง)
create or replace view public.gf_attribute_leaderboard with (security_invoker = true) as
with params as (select 10 as min_n),
co as (select company_key, count(*) n from public.green_flag_responses group by 1),
s as (select company_key, code, sum(points) pts, count(*) filter (where tier=1) t1 from public.gf_votes group by 1,2)
select a.code, a.label, pl.name as pillar_name,
  rank() over (partition by s.code order by s.pts::numeric/co.n desc, co.n desc) as rank,
  cs.company_name, co.n as respondents,
  round(s.pts::numeric/co.n, 2) as avg_points,
  round(100.0*s.t1/co.n, 1) as pct_ranked_first
from s join co using (company_key)
join public.green_flag_attributes a on a.code = s.code
join public.green_flag_pillars pl on pl.pillar = a.pillar
join public.gf_company_summary cs using (company_key), params
where co.n >= params.min_n
order by a.code, rank;

-- 4.5 ภาพรวมทั้งประเทศ: attribute ไหนถูกเลือกมากที่สุด
create or replace view public.gf_overall_attributes with (security_invoker = true) as
select a.code, a.label, pl.name as pillar_name,
  count(*) filter (where v.tier=1) as tier1_votes,
  count(*) filter (where v.tier=2) as tier2_votes,
  count(*) filter (where v.tier=3) as tier3_votes,
  sum(v.points) as total_points
from public.gf_votes v
join public.green_flag_attributes a on a.code = v.code
join public.green_flag_pillars pl on pl.pillar = a.pillar
group by a.code, a.label, pl.name
order by total_points desc;

-- 4.6 รายชื่อบริษัทที่ผู้ตอบพิมพ์เอง (ไว้ตรวจ/รวมชื่อที่สะกดต่างกัน)
create or replace view public.gf_company_names_to_review with (security_invoker = true) as
select company_name, company_key, count(*) n, bool_or(company_listed) any_from_list
from public.green_flag_responses group by 1,2 order by n desc;

-- 4.7 รายชื่ออีเมล (ผู้ที่ขอรับผล / รับข่าวสาร / ใช้จับรางวัล)
create or replace view public.gf_email_list with (security_invoker = true) as
select distinct on (lower(email)) lower(email) as email, opt_report, opt_news, created_at
from public.green_flag_responses where email is not null
order by lower(email), created_at;

-- views ทั้งหมดห้าม anon อ่าน
revoke all on public.gf_votes, public.gf_company_summary, public.gf_pillar_leaderboard,
  public.gf_attribute_leaderboard, public.gf_overall_attributes, public.gf_company_names_to_review,
  public.gf_email_list from anon, authenticated;

-- ---------- 5) (ไม่บังคับ) รวมชื่อบริษัทที่สะกดต่างกัน ----------
-- ตัวอย่าง: update public.green_flag_responses set company_name = 'SCG (เอสซีจี)' where company_key in ('scg','เอสซีจี','ปูนซิเมนต์ไทย');
