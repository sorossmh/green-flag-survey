/* Green Flag Survey — app logic */
(function () {
  "use strict";

  const CFG = window.GF_CONFIG;
  const ATTR = window.ATTRIBUTES;
  const ATTR_BY = Object.fromEntries(ATTR.map(a => [a.code, a]));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const state = {
    sessionId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
    startedAt: new Date().toISOString(),
    companyListed: false,
    tiers: { 1: null, 2: null, 3: null },
    order: shuffle(ATTR.map(a => a.code)),
    submitted: false,
    result: null
  };

  function shuffle(arr) {
    if (!CFG.SHUFFLE_ATTRIBUTES) return arr.slice();
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ================= navigation ================= */
  function show(name) {
    $$(".screen").forEach(s => s.classList.toggle("is-active", s.dataset.screen === name));
    window.scrollTo(0, 0);
    if (name === "demo") autosizeAll();
    if (name === "rank") renderRank();
    if (name === "story2") renderChosen();
  }
  function go(name) {
    history.pushState({ s: name }, "", "#" + name);
    show(name);
  }
  window.addEventListener("popstate", e => {
    if (state.submitted) { history.pushState({ s: "result" }, "", "#result"); show("result"); return; }
    const s = (e.state && e.state.s) || "intro";
    show(s);
  });
  history.replaceState({ s: "intro" }, "", location.pathname + location.search);

  $$("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
  $$("[data-back]").forEach(b => b.addEventListener("click", () => history.back()));

  /* progress bars */
  $$(".progress").forEach(p => {
    const n = +p.dataset.progress;
    p.innerHTML = [1, 2, 3, 4].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("");
    p.setAttribute("aria-label", `ขั้นที่ ${n} จาก 4`);
  });

  /* ================= หน้า 3 PDPA ================= */
  $("#pdpaNext").addEventListener("click", () => {
    const ok = $("#pdpaConsent").checked;
    $("#pdpaErr").hidden = ok;
    if (ok) go("demo");
  });
  $("#pdpaConsent").addEventListener("change", () => { if ($("#pdpaConsent").checked) $("#pdpaErr").hidden = true; });

  /* modal / sheet helpers */
  let lastFocus = null;
  function openModal(el) { lastFocus = document.activeElement; el.hidden = false; document.body.style.overflow = "hidden"; const f = el.querySelector("button, [href]"); f && f.focus(); }
  function closeModal(el) { el.hidden = true; document.body.style.overflow = ""; lastFocus && lastFocus.focus(); }
  $$(".sheet").forEach(sh => sh.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeModal(sh); }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".sheet").forEach(sh => { if (!sh.hidden) closeModal(sh); }); });
  $("#openPolicy").addEventListener("click", e => { e.preventDefault(); openModal($("#policy")); });

  /* ================= หน้า 4 Demographic ================= */
  const D = window.DEMO;
  const SELECTS = {
    age: D.age, orgType: D.orgType, jobField: D.jobField, jobLevel: D.jobLevel,
    tenure: D.tenure, location: [...D.provinces, D.remote], size: D.size
  };
  Object.entries(SELECTS).forEach(([id, opts]) => {
    const sel = $("#" + id);
    sel.innerHTML = `<option value="" disabled selected hidden>เลือก</option>` + opts.map(o => `<option>${esc(o)}</option>`).join("");
    sel.addEventListener("change", () => {
      const chip = sel.closest(".chip");
      chip.querySelector(".chip-text").textContent = sel.value || "เลือก";
      chip.classList.toggle("filled", !!sel.value);
      chip.classList.remove("invalid");
      if (id === "jobField") {
        const other = sel.value.startsWith("อื่น");
        $("#jobFieldOther").hidden = !other;
        if (other) { autosize($("#jobFieldOther")); $("#jobFieldOther").focus(); }
      }
    });
  });
  /* ช่องพิมพ์ยืด/หดตามความยาวข้อความ */
  const measurer = document.createElement("canvas").getContext("2d");
  function autosize(el) {
    const cs = getComputedStyle(el);
    measurer.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text = el.value || el.placeholder;
    const minW = el.id === "company" ? 150 : 100;
    const maxW = el.closest(".madlib").clientWidth - 8;
    if (maxW <= 0) return;                    // หน้ายังไม่แสดง
    el.style.width = Math.min(maxW, Math.max(minW, measurer.measureText(text).width + 34)) + "px";
  }
  ["nickname", "jobFieldOther", "company"].forEach(id => {
    const el = $("#" + id);
    el.addEventListener("input", () => {
      autosize(el);
      if (id !== "company") { el.classList.toggle("filled", !!el.value.trim()); el.classList.remove("invalid"); }
    });
  });
  const autosizeAll = () => ["nickname", "jobFieldOther", "company"].forEach(id => autosize($("#" + id)));
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(autosizeAll);
  window.addEventListener("resize", autosizeAll);

  /* ถ้าแสดง error อยู่ ให้นับใหม่ทุกครั้งที่ผู้ตอบแก้ */
  function demoMissing(mark) {
    const missing = [];
    Object.keys(SELECTS).forEach(id => {
      const sel = $("#" + id);
      if (!sel.value) { missing.push(id); mark && sel.closest(".chip").classList.add("invalid"); }
    });
    if ($("#jobField").value.startsWith("อื่น") && !$("#jobFieldOther").value.trim()) { missing.push("jobFieldOther"); mark && $("#jobFieldOther").classList.add("invalid"); }
    if (companyName().length < 2) { missing.push("company"); mark && coInput.classList.add("invalid"); }
    return missing;
  }
  function showDemoErr(missing) {
    const err = $("#demoErr");
    err.hidden = !missing.length;
    err.textContent = missing.length ? "ยังเหลือช่องที่ต้องเลือก/กรอกอีก " + missing.length + " ช่อง (ช่องสีแดง) — ชื่อเล่นไม่บังคับนะ" : "";
  }
  $("#demoForm").addEventListener("input", () => { if (!$("#demoErr").hidden) showDemoErr(demoMissing(false)); });
  $("#demoForm").addEventListener("change", () => { if (!$("#demoErr").hidden) showDemoErr(demoMissing(false)); });

  /* ---- company autocomplete ---- */
  const norm = s => String(s).toLowerCase().replace(/[\s.\-()'’&/,]/g, "");
  const COMPANIES = (window.COMPANIES || []).map(line => {
    const [name, alias = ""] = line.split("|").map(s => s.trim());
    return { name, key: norm(name + " " + alias) };
  });
  const coInput = $("#company"), acList = $("#acList");
  let acItems = [], acIdx = -1;

  function highlight(name, q) {
    const i = name.toLowerCase().indexOf(q.toLowerCase());
    if (!q || i < 0) return esc(name);
    return esc(name.slice(0, i)) + "<mark>" + esc(name.slice(i, i + q.length)) + "</mark>" + esc(name.slice(i + q.length));
  }
  function renderAc() {
    const q = coInput.value.trim();
    if (!q) { closeAc(); return; }
    const nq = norm(q);
    const starts = [], has = [];
    COMPANIES.forEach(c => {
      const nn = norm(c.name);
      if (nn.startsWith(nq)) starts.push(c); else if (c.key.includes(nq)) has.push(c);
    });
    const hits = starts.concat(has).slice(0, 8);
    const exact = hits.some(c => c.name.toLowerCase() === q.toLowerCase());
    acItems = hits.map(c => ({ name: c.name, listed: true }));
    if (!exact) acItems.push({ name: q, listed: false });
    acIdx = -1;
    acList.innerHTML = acItems.map((it, i) =>
      `<li role="option" id="ac${i}" data-i="${i}" class="${it.listed ? "" : "ac-own"}">${it.listed ? highlight(it.name, q) : `ใช้ชื่อ “${esc(it.name)}”`}</li>`
    ).join("");
    acList.hidden = false;
    coInput.setAttribute("aria-expanded", "true");
  }
  function closeAc() { acList.hidden = true; coInput.setAttribute("aria-expanded", "false"); acIdx = -1; }
  function pickAc(i) {
    const it = acItems[i]; if (!it) return;
    coInput.value = it.name;
    state.companyListed = it.listed;
    coInput.classList.add("filled"); coInput.classList.remove("invalid");
    autosize(coInput);
    closeAc();
  }
  coInput.addEventListener("input", () => {
    state.companyListed = false;
    coInput.classList.toggle("filled", !!coInput.value.trim());
    coInput.classList.remove("invalid");
    renderAc();
  });
  coInput.addEventListener("keydown", e => {
    if (acList.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      acIdx = (acIdx + (e.key === "ArrowDown" ? 1 : -1) + acItems.length) % acItems.length;
      $$("li", acList).forEach((li, i) => li.setAttribute("aria-selected", i === acIdx));
      coInput.setAttribute("aria-activedescendant", "ac" + acIdx);
    } else if (e.key === "Enter") { e.preventDefault(); pickAc(acIdx >= 0 ? acIdx : 0); }
    else if (e.key === "Escape") closeAc();
  });
  acList.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pickAc(+li.dataset.i); } });
  coInput.addEventListener("blur", () => {
    setTimeout(closeAc, 120);
    // ถ้าพิมพ์ตรงกับรายชื่อพอดี ให้ถือว่าเลือกจากรายชื่อ
    const m = COMPANIES.find(c => norm(c.name) === norm(coInput.value));
    if (m) { coInput.value = m.name; state.companyListed = true; }
  });

  function companyName() { return coInput.value.trim().replace(/\s+/g, " "); }

  $("#demoNext").addEventListener("click", () => {
    const missing = demoMissing(true);
    showDemoErr(missing);
    if (missing.length) return;
    $$(".co-name").forEach(el => el.textContent = companyName());
    go("rank");
  });

  /* ================= หน้า 5 เลือก 3 อันดับ ================= */
  const sheet = $("#sheet"), sheetList = $("#sheetList");
  let sheetTier = 1;

  function availableFor(tier) {
    const taken = [];
    for (let t = 1; t < tier; t++) if (state.tiers[t]) taken.push(state.tiers[t]);
    return state.order.filter(c => !taken.includes(c));
  }
  function renderRank() {
    $$(".pick").forEach(btn => {
      const t = +btn.dataset.tier, code = state.tiers[t];
      const a = code && ATTR_BY[code];
      btn.classList.toggle("filled", !!a);
      btn.querySelector(".pick-text").innerHTML = a
        ? `${esc(a.label)}<small>${esc(a.desc)}</small>`
        : `เลือก Green Flag อันดับ ${t}`;
      btn.disabled = t > 1 && !state.tiers[t - 1];
    });
  }
  function openSheet(tier) {
    sheetTier = tier;
    $("#sheetTitle").textContent = "Green Flag อันดับ " + tier;
    sheetList.innerHTML = availableFor(tier).map(code => {
      const a = ATTR_BY[code];
      return `<li><button type="button" data-code="${code}" aria-pressed="${state.tiers[tier] === code}"><b>${esc(a.label)}</b><span>${esc(a.desc)}</span></button></li>`;
    }).join("");
    openModal(sheet);
    const cur = sheetList.querySelector('[aria-pressed="true"]');
    (cur || sheetList.querySelector("button")).focus();
  }
  function choose(tier, code) {
    state.tiers[tier] = code;
    // ตัดข้อที่ชนกับอันดับก่อนหน้าออกจากอันดับถัดไป
    for (let t = tier + 1; t <= 3; t++) {
      const prev = []; for (let u = 1; u < t; u++) prev.push(state.tiers[u]);
      if (state.tiers[t] && prev.includes(state.tiers[t])) state.tiers[t] = null;
    }
    renderRank();
    $("#rankErr").hidden = true;
  }
  $$(".pick").forEach(btn => btn.addEventListener("click", () => openSheet(+btn.dataset.tier)));
  sheetList.addEventListener("click", e => {
    const b = e.target.closest("button[data-code]"); if (!b) return;
    choose(sheetTier, b.dataset.code);
    closeModal(sheet);
    const next = $(`.pick[data-tier="${sheetTier + 1}"]`);
    if (next && !state.tiers[sheetTier + 1]) setTimeout(() => next.focus(), 50);
  });
  $("#rankNext").addEventListener("click", () => {
    const ok = state.tiers[1] && state.tiers[2] && state.tiers[3];
    $("#rankErr").hidden = !!ok;
    if (ok) go("story2");
  });

  /* ================= หน้า 6 เหตุผล + อีเมล ================= */
  function renderChosen() {
    const a = ATTR_BY[state.tiers[1]];
    if (!a) return;
    $("#chosenTier1").innerHTML = `<small>Green Flag อันดับ 1 ที่คุณเลือก</small><b>${esc(a.label)}</b><span>${esc(a.desc)}</span>`;
    $$(".t1-label").forEach(el => el.textContent = a.label);
  }
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  $("#email").addEventListener("input", () => $("#email").classList.remove("invalid"));
  ["reason", "friend"].forEach(id => $("#" + id).addEventListener("input", () => {
    $("#" + id).classList.remove("invalid");
    const err = $("#story2Err");
    if (!err.hidden && !$("#reason").classList.contains("invalid") && !$("#friend").classList.contains("invalid") && err.textContent.startsWith("เล่า")) err.hidden = true;
  }));

  $("#submitBtn").addEventListener("click", async () => {
    const email = $("#email").value.trim();
    const optReport = $("#optReport").checked, optNews = $("#optNews").checked;
    const err = $("#story2Err");
    let msg = "";
    const emptyOpen = ["reason", "friend"].filter(id => $("#" + id).value.trim().length < 2);
    emptyOpen.forEach(id => $("#" + id).classList.add("invalid"));
    if (emptyOpen.length) msg = "เล่าให้เราฟังอีกนิดนะ ช่องสีแดงยังว่างอยู่";
    else if (email && !emailRe.test(email)) msg = "รูปแบบอีเมลยังไม่ถูกต้อง";
    else if (!email && (optReport || optNews)) msg = "กรอกอีเมลด้วยนะ เราจะได้ส่งผลให้คุณได้";
    if (msg) { err.textContent = msg; err.hidden = false; if (msg.includes("อีเมล")) $("#email").classList.add("invalid"); return; }
    err.hidden = true;

    const btn = $("#submitBtn");
    btn.disabled = true;
    const t1 = ATTR_BY[state.tiers[1]];
    const animal = window.PILLARS[t1.pillar].animal;
    const jf = $("#jobField").value;

    const payload = {
      session_id: state.sessionId,
      started_at: state.startedAt,
      nickname: $("#nickname").value.trim() || null,
      age_range: $("#age").value,
      org_type: $("#orgType").value,
      job_field: jf,
      job_field_other: jf.startsWith("อื่น") ? $("#jobFieldOther").value.trim() : null,
      job_level: $("#jobLevel").value,
      company_name: companyName(),
      company_listed: state.companyListed,
      tenure: $("#tenure").value,
      location: $("#location").value,
      company_size: $("#size").value,
      tier1: state.tiers[1], tier2: state.tiers[2], tier3: state.tiers[3],
      tier1_pillar: t1.pillar,
      tier2_pillar: ATTR_BY[state.tiers[2]].pillar,
      tier3_pillar: ATTR_BY[state.tiers[3]].pillar,
      result_animal: animal,
      reason_text: $("#reason").value.trim() || null,
      friend_text: $("#friend").value.trim() || null,
      email: email || null,
      opt_report: optReport,
      opt_news: optNews,
      pdpa_consent: $("#pdpaConsent").checked,
      pdpa_version: CFG.PDPA_VERSION,
      option_order: state.order.join(",")
    };

    if (!$("#website").value) {        // honeypot ว่าง = คนจริง
      await sendOrQueue(payload);
    }
    state.submitted = true;
    state.result = animal;
    renderResult(animal, payload);
    history.replaceState({ s: "result" }, "", "#result");
    show("result");
    btn.disabled = false;
  });

  /* ================= ส่งข้อมูล ================= */
  const configured = () => CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes("YOUR-PROJECT") && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.includes("YOUR-");
  async function post(payload) {
    const res = await fetch(`${CFG.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${CFG.TABLE}`, {
      method: "POST",
      headers: Object.assign({
        "Content-Type": "application/json",
        apikey: CFG.SUPABASE_ANON_KEY,
        Prefer: "return=minimal"
      }, CFG.SUPABASE_ANON_KEY.startsWith("eyJ") ? { Authorization: "Bearer " + CFG.SUPABASE_ANON_KEY } : {}),
      body: JSON.stringify(payload)
    });
    if (res.status === 409) return true;           // ส่งซ้ำ (session_id เดิม) ถือว่าสำเร็จ
    if (!res.ok) throw new Error(res.status + " " + await res.text());
    return true;
  }
  function queue() { try { return JSON.parse(localStorage.getItem("gf_pending") || "[]"); } catch (e) { return []; } }
  function saveQueue(q) { try { localStorage.setItem("gf_pending", JSON.stringify(q)); } catch (e) { } }
  async function sendOrQueue(payload) {
    if (!configured()) { console.info("[Green Flag] โหมดทดสอบ — ยังไม่ได้ตั้งค่า Supabase ใน config.js", payload); return; }
    try {
      await withTimeout(post(payload), 8000);
    } catch (e) {
      console.warn("ส่งไม่สำเร็จ เก็บไว้ส่งใหม่", e);
      const q = queue(); q.push(payload); saveQueue(q);
      setTimeout(flushQueue, 5000);
    }
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms))]); }
  async function flushQueue() {
    if (!configured()) return;
    const q = queue(); if (!q.length) return;
    const left = [];
    for (const p of q) { try { await post(p); } catch (e) { left.push(p); } }
    saveQueue(left);
  }
  flushQueue();
  window.addEventListener("online", flushQueue);

  /* ================= หน้า 7 ผลลัพธ์ ================= */
  function renderResult(animal, p) {
    const A = window.ANIMALS[animal];
    const img = $("#resultImg");
    img.src = A.img; img.alt = A.alt;
    $("#resultHi").textContent = (p.nickname ? p.nickname + " — " : "") + "นี่คือ Green Flag ของ " + p.company_name;
    const save = $("#saveBtn");
    save.href = A.img;
    save.setAttribute("download", `green-flag-${animal}.jpg`);
    $("#resultTop3").innerHTML = `<h4>3 Green Flag ของ ${esc(p.company_name)} ในแบบของคุณ</h4><ol>` +
      [p.tier1, p.tier2, p.tier3].map(c => `<li>${esc(ATTR_BY[c].label)}</li>`).join("") + "</ol>";
  }

  $("#shareBtn").addEventListener("click", async () => {
    const A = window.ANIMALS[state.result];
    const url = location.origin + location.pathname;
    const text = `บริษัทของฉัน Green Flag แบบ${A.th}! แล้วบริษัทคุณล่ะ Green Flag แบบไหน?`;
    try {
      if (navigator.canShare) {
        const blob = await (await fetch(A.img)).blob();
        const file = new File([blob], `green-flag-${state.result}.jpg`, { type: "image/jpeg" });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + " " + url }); return; }
      }
      if (navigator.share) { await navigator.share({ title: "บริษัทคุณ Green Flag แบบไหน?", text, url }); return; }
      await navigator.clipboard.writeText(text + " " + url);
      toast("คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย");
    } catch (e) { if (e.name !== "AbortError") toast("แชร์ไม่สำเร็จ ลองบันทึกรูปแล้วส่งแทนนะ"); }
  });

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, 2600);
  }

  /* preload รูปผลลัพธ์เมื่อถึงหน้า 5 */
  let preloaded = false;
  $$(".pick").forEach(b => b.addEventListener("click", () => {
    if (preloaded) return; preloaded = true;
    Object.values(window.ANIMALS).forEach(a => { const i = new Image(); i.src = a.img; });
  }, { once: true }));
})();
