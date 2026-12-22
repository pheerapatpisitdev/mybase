import { icons } from "./icons.js";
import {
  categories,
  spinTarget,
  wrap,
  selection,
  restore,
  suggestions,
} from "./domain.js";
const $ = (id) => document.getElementById(id),
  ic = (n) => icons[n];
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const groups = ["เสื้อ", "กางเกง", "รองเท้า", "เข็มขัด", "นาฬิกา", "ถุงเท้า", "แจ็กเก็ต"];
const JACKET = 6; // jackets are an outer layer worn over the top, on or off
const ROWS = groups.length; // rows 3-5 (belt, watch, socks) are props beside the top: no stage arrows or drag
const isProp = (k) => k > 2 && k < JACKET;
const storageKey = "mybase.spin.looks.v1";
let wardrobe,
  ids,
  names,
  colors,
  tones,
  outfit = Array(groups.length).fill(0),
  jacketOn = false,
  tab = 0,
  locks = Array(groups.length).fill(false),
  timer,
  saved = [];
async function getJSON(url, opts) {
  const response = await fetch(url, opts);
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
// A new photo path invalidates the old crop, even for the same item.
async function fingerprint(path) {
  if (!crypto.subtle) return "";
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(path),
  );
  return Array.from(new Uint8Array(bytes).slice(0, 12), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
async function init() {
  const [{ items }, crops] = await Promise.all([
    getJSON("/api/spin"),
    getJSON("/spin-ui/crops.json").catch(() => ({})),
  ]);
  const usable = items.filter(
    (it) =>
      typeof it.id === "string" &&
      it.id &&
      /^\/p\/[a-f0-9]{32}$/.test(it.photo),
  );
  await Promise.all(
    usable.map(async (it) => {
      it.crop = crops[await fingerprint(it.photo)];
    }),
  );
  wardrobe = categories.map((cats) =>
    usable
      .filter((it) => cats.includes(it.cat))
      .sort((a, b) => (a.crop?.rank ?? 999) - (b.crop?.rank ?? 999)),
  );
  if (!wardrobe.some((row) => row.length)) {
    $("loading").innerHTML =
      'ยังไม่มีเสื้อ กางเกง หรือรองเท้าที่มีรูป<br><a href="/">กลับไปเพิ่มรูปในคลังของ</a>';
    return;
  }
  const rows = (fn) => wardrobe.map((row) => row.map(fn));
  ids = rows((it) => it.id);
  names = rows((it) => escape(it.crop?.title || it.name || "ไม่มีชื่อ"));
  colors = rows((it) => it.crop?.color || "#dddcd6");
  tones = rows((it) => escape(it.brand || it.color));
  tab = ids.findIndex((row) => row.length);
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data)) saved = data.filter((o) => restore(ids, o));
  } catch {}
  const all = wardrobe.flat(),
    generated = all.filter((it) => it.crop?.ai).length;
  document.querySelector(".title p").textContent =
    `รูปจากตู้ ${all.length - generated} ชิ้น · ภาพจำลอง AI ${generated} ชิ้น`;
  $("pictures").innerHTML =
    (generated
      ? '<image id="atlas" width="1122" height="1402" href="/spin-ui/looks.png"/>'
      : "") +
    wardrobe
      .map((row, k) => row.map((it, i) => picture(it, k, i)).join(""))
      .join("");
  $("loading").hidden = true;
  $("nav").hidden = false;
  document.querySelector("main").hidden = false;
  render();
}
// Pieces without a traced or AI cut-out show the automatic background-free copy (/c/…); the original stays in คลังของ.
function src(it) {
  return /^\/c\/[a-f0-9]{32}$/.test(it.cut || "") ? it.cut : it.photo;
}
function picture(it, k, i) {
  const id = `p${k}-${i}`,
    c = it.crop;
  if (!c)
    return `<image id="${id}" width="100" height="100" href="${src(it)}"/>`; // no ready-made cut-out yet: use the automatic one
  const [x, y, w, h] = c.box;
  const mask = c.ai
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`
    : `<polygon points="${c.points}"/>`;
  const content = c.ai
    ? '<use href="#atlas"/>'
    : `<image x="${296 * Math.floor(x / 296)}" y="${389 * Math.floor(y / 389)}" width="296" height="292" href="${it.photo}"/>`;
  return `<clipPath id="mask${id}">${mask}</clipPath><g id="${id}" clip-path="url(#mask${id})">${content}</g>`;
}
function label(k, i) {
  return wardrobe[k][i]?.crop?.ai ? "<em>AI</em>" : "";
}
function photo(k, i, x, y, w, h) {
  const it = wardrobe[k][i];
  if (!it && k > 2) return "";
  if (!it)
    return `<text x="160" y="${y + h / 2}" text-anchor="middle" fill="#78776b" font-size="21">ยังไม่มีรูป${groups[k]}</text>`;
  const box = it.crop?.box || [0, 0, 100, 100];
  return `<svg overflow="hidden" viewBox="${box.join(" ")}" x="${x}" y="${y}" width="${w}" height="${h}"><use href="#p${k}-${i}"/></svg>`;
}
function item(k, i) {
  return (
    '<svg class="art" viewBox="0 0 100 100">' +
    photo(k, i, 1, 1, 98, 98) +
    "</svg>"
  );
}
// wear: is a jacket worn over the top? Then top and jacket overlap like a styled flat-lay.
function piece(k, i, wear = jacketOn) {
  const short = k === 1 && /ขาสั้น|shorts/i.test(wardrobe[k][i]?.name);
  if (k === 0 && wear) return photo(0, i, -2, 12, 238, 232); // flat-lay: top peeks out at the upper left
  return photo(
    k,
    i,
    [9, 26, 62, 0, 238, 0, 66][k],
    short ? 306 : [26, 292, 636, 236, 168, 112, 52][k],
    [302, 268, 196, 96, 82, 78, 254][k],
    short ? 250 : [288, 340, 100, 70, 124, 104, 262][k],
  );
}
// a look's positions use -1 for "no jacket"
const LAYERS = [2, 1, 0, JACKET, 3, 4, 5];
function figure() {
  return (
    '<svg class="man" viewBox="0 0 320 740">' +
    LAYERS
      .map((k) => {
        if (k === JACKET && !jacketOn) return `<g id="track${k}"></g>`;
        const n = ids[k].length,
          count = n <= 1 ? 1 : n === 2 ? 4 : n === 3 ? 6 : n;
        return (
          `<g id="track${k}">` +
          Array.from(
            { length: count },
            (_, i) => "<g>" + piece(k, wrap(i, n)) + "</g>",
          ).join("") +
          "</g>"
        );
      })
      .join("") +
    "</svg>"
  );
}
function model(o) {
  return (
    '<svg viewBox="0 0 320 740">' +
    LAYERS.map((k) => (k === JACKET && o[k] < 0 ? "" : piece(k, o[k], o[JACKET] >= 0 && ids[JACKET].length > 0))).join("") +
    "</svg>"
  );
}

function msg(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 2100);
}
function zoom() {
  $("stage").classList.toggle("zoom");
}
function lock(k) {
  if (!ids[k].length) return msg("ยังไม่มี" + groups[k] + "ให้ล็อก");
  if (k === JACKET && !jacketOn) return msg("ใส่แจ็กเก็ตก่อนล็อก");
  locks[k] = !locks[k];
  render();
  msg((locks[k] ? "ล็อก" : "ปลดล็อก") + groups[k] + "แล้ว");
}
function reset() {
  outfit = Array(ROWS).fill(0);
  locks.fill(false);
  jacketOn = false;
  tracks = [];
  tab = ids.findIndex((row) => row.length);
  render();
}
const stage = $("stage"),
  mod = (x, k) => wrap(x, ids[k].length),
  still = matchMedia("(prefers-reduced-motion: reduce)");
let busy = false,
  drag = null,
  tracks = [],
  pitch;
function toggleJacket() {
  if (busy || drag) return;
  if (!ids[JACKET].length) return msg("ยังไม่มีแจ็กเก็ตในตู้");
  if (locks[JACKET]) return msg("ปลดล็อกแจ็กเก็ตก่อน");
  jacketOn = !jacketOn;
  if (jacketOn) tab = JACKET;
  tracks = [];
  render();
  msg(jacketOn ? "ใส่แจ็กเก็ตทับแล้ว" : "ถอดแจ็กเก็ตแล้ว");
}
function drawWheels() {
  $("figure").innerHTML = figure();
  tracks = groups.map((_, k) => Array.from($("track" + k).children));
  resizeWheel();
}
function resizeWheel() {
  if (!tracks.length) return;
  const r = stage.getBoundingClientRect();
  pitch = Math.min(350, ((r.width * 740) / (0.91 * r.height)) * 0.39);
  if (!busy && !drag) outfit.forEach((x, k) => place(k, x));
}
new ResizeObserver(resizeWheel).observe(stage);
function place(k, x) {
  const y = [180, 461, 686, 271, 230, 164, 180][k],
    small = isProp(k); // belt, watch and socks stand beside the outfit like props and turn in place
  tracks[k].forEach((node, i) => {
    let d = i - x;
    d -= tracks[k].length * Math.round(d / tracks[k].length);
    const a = Math.abs(d);
    if (a >= (small ? 1 : 1.65)) {
      node.style.display = "none";
      return;
    }
    node.style.display = "";
    let side = Math.min(a, 1),
      s = 1 - 0.41 * side;
    let dx = ((small ? 0.35 : 1) * pitch * Math.sin(d * 0.82)) / Math.sin(0.82),
      dy = small ? 0 : (k === 0 || k === JACKET ? -1 : 1) * (k === 2 ? 9 : 38) * d * d;
    node.setAttribute(
      "transform",
      "translate(" +
        (160 + dx) +
        " " +
        (y + dy) +
        ") rotate(" +
        (d * [-17, 15, 8, 0, 0, 0, -17][k] + [0, 0, 0, -9, 8, -6, 0][k]) + // props lean a little, like a styled flat-lay
        ") scale(" +
        s +
        ") translate(-160 -" +
        y +
        ")",
    );
    node.style.opacity = small ? 1 - side : (1 - 0.57 * side) * Math.min(1, (1.65 - a) / 0.65);
  });
}
function motion(on) {
  busy = on;
  stage.classList.toggle("moving", on);
  document
    .querySelectorAll(
      'header button,.title button,.left button,.right button,#controls button,.stage [aria-label="คืนชุดเริ่มต้น"]',
    )
    .forEach((b) => (b.disabled = on));
}
function run(from, to, duration, random = false) {
  const start = performance.now();
  motion(true);
  function frame(t) {
    let done = true;
    to.forEach((v, k) => {
      const u =
        still.matches || from[k] === v
          ? 1
          : Math.min(1, Math.max(0, (t - start) / duration[k]));
      if (u < 1) done = false;
      place(k, from[k] + (v - from[k]) * (1 - Math.pow(1 - u, random ? 4 : 3)));
    });
    if (!done) {
      requestAnimationFrame(frame);
      return;
    }
    outfit = to.map(mod);
    motion(false);
    render();
  }
  requestAnimationFrame(frame);
}
function pick(k, i) {
  if (busy || drag) return;
  if (k === JACKET && !jacketOn && !locks[k]) { // choosing a jacket puts it on
    jacketOn = true;
    outfit[k] = i;
    tab = k;
    tracks = [];
    return render();
  }
  if (ids[k].length < 2) return;
  if (locks[k]) return msg("ปลดล็อก" + groups[k] + "ก่อนเปลี่ยน");
  tab = k;
  let to = [...outfit],
    delta = i - to[k];
  to[k] +=
    Math.abs(delta) === 1
      ? delta
      : delta - ids[k].length * Math.round(delta / ids[k].length);
  run([...outfit], to, Array(ROWS).fill(420));
}
function shuffle() {
  if (busy || drag) return;
  if (locks.every(Boolean)) return msg("ปลดล็อกอย่างน้อย 1 ชิ้น");
  if (ids[JACKET].length && !locks[JACKET]) { // Spin also decides: jacket on or off
    const wear = Math.random() < 0.5;
    if (wear !== jacketOn) { jacketOn = wear; tracks = []; render(); }
  }
  let to = outfit.map((x, k) => spinTarget(x, ids[k].length, locks[k] || (k === JACKET && !jacketOn), k));
  if (to.every((v, k) => v === outfit[k]))
    return msg("ไม่มีชิ้นอื่นให้สุ่มในแถวที่ปลดล็อก");
  run([...outfit], to, [1650, 2250, 2850, 1950, 2550, 2350, 1850], true);
}
stage.addEventListener("pointerdown", (e) => {
  if (e.button || !e.isPrimary || busy || drag || e.target.closest("button"))
    return;
  const r = stage.getBoundingClientRect(),
    y = (e.clientY - r.top) / r.height,
    k = y < 0.48 ? (jacketOn ? JACKET : 0) : y < 0.8 ? 1 : 2;
  if (ids[k].length < 2) return;
  if (locks[k]) return msg(groups[k] + "ถูกล็อกอยู่");
  stage.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    k,
    x: e.clientX,
    last: e.clientX,
    t: performance.now(),
    v: 0,
    pos: outfit[k],
    step: r.width * 0.36,
    active: false,
  };
});
stage.addEventListener("pointermove", (e) => {
  let d = drag;
  if (!d || d.id !== e.pointerId) return;
  const dx = e.clientX - d.x;
  if (!d.active && Math.abs(dx) < 5) return;
  if (!d.active) {
    d.active = true;
    motion(true);
    stage.classList.add("dragging");
  }
  const t = performance.now();
  d.v =
    0.55 * d.v +
    (((0.45 * (d.last - e.clientX)) / d.step) * 1000) / Math.max(8, t - d.t);
  d.last = e.clientX;
  d.t = t;
  d.pos = outfit[d.k] - dx / d.step;
  place(d.k, d.pos);
});
function release(e) {
  let d = drag;
  if (!d || d.id !== e.pointerId) return;
  drag = null;
  stage.classList.remove("dragging");
  let k = d.k,
    from = [...outfit],
    to = [...outfit];
  tab = k;
  if (d.active) {
    from[k] = d.pos;
    if (e.type === "pointerup")
      to[k] = Math.round(
        d.pos +
          (performance.now() - d.t < 90
            ? Math.max(-2, Math.min(2, d.v * 0.13))
            : 0),
      );
  } else if (e.type === "pointerup") {
    const r = stage.getBoundingClientRect(),
      x = (d.x - r.left) / r.width;
    to[k] += x < 0.27 ? -1 : x > 0.73 ? 1 : 0;
  }
  run(from, to, Array(ROWS).fill(390));
}
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  stage.addEventListener(event, release);
function current() {
  const look = selection(ids, outfit);
  if (!jacketOn) look[JACKET] = null;
  return look;
}
function savedIndex() {
  const key = JSON.stringify(current());
  return saved.findIndex((o) => JSON.stringify(o) === key);
}
function saveLook() {
  const index = savedIndex(),
    next = saved.slice();
  if (index < 0) next.unshift(current());
  else next.splice(index, 1);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    return msg("บันทึกไม่ได้ โปรดตรวจพื้นที่เบราว์เซอร์");
  }
  saved = next;
  msg(index < 0 ? "เก็บไว้ใน Lookbook แล้ว" : "นำออกจาก Lookbook แล้ว");
  render();
}
function choose(k) {
  tab = k;
  render();
}
let request;
async function show(mode) {
  const ai = mode === 1,
    modal = $("modal");
  modal.innerHTML = `<div class="row"><h2>${ai ? "AI Stylist" : "Lookbook"}</h2><button class="circle" aria-label="ปิด" onclick="this.closest('dialog').close()">${ic("x")}</button></div>
 <p class="small">${ai ? "แนะนำจากเสื้อผ้าในตู้ โดยคงชิ้นที่ล็อกไว้" : "เก็บในเบราว์เซอร์นี้ · ไม่เพิ่มประวัติการสวมใส่"}</p><section id="results" aria-live="polite"></section>`;
  modal.showModal();
  const target = $("results");
  let looks;
  if (ai) {
    target.innerHTML = '<p class="empty">กำลังจับคู่ชุด…</p>';
    const choices = wardrobe.map((row, k) =>
      row
        .filter((_, i) => !locks[k] || i === outfit[k])
        .slice(0, 80)
        .map((it) => [it.id, it.name, it.color, it.brand]),
    );
    const prompt =
      'แนะนำชุดภาษาไทยไม่เกิน 3 ชุดที่ต่างกัน เลือกหนึ่ง id ต่อแถวที่มีข้อมูล (เสื้อ กางเกง รองเท้า เข็มขัด นาฬิกา ถุงเท้า และแจ็กเก็ตทับจะใส่หรือไม่ใส่ก็ได้) ใช้เฉพาะ id ที่ให้ ตอบ JSON {"outfits":[{"title":"ชื่อลุค","why":"เหตุผลสั้น ๆ","items":["id"]}]} ข้อมูลแต่ละชิ้นคือ id ชื่อ สี ยี่ห้อ: ' +
      JSON.stringify(choices);
    request = new AbortController();
    try {
      const { result } = await getJSON("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: request.signal,
      });
      looks = suggestions(ids, locks, outfit, result);
      if (!looks.length) throw Error("no looks");
    } catch {
      target.innerHTML =
        '<p class="empty">ยังขอชุดจาก AI ไม่ได้ ลองอีกครั้งหรือกด Spin เพื่อสุ่มชุด</p>';
      return;
    }
  } else {
    looks = saved.map((o, i) => {
      const pos = restore(ids, o);
      if (pos && (o[JACKET] ?? null) === null) pos[JACKET] = -1;
      return {
        pos,
        title: "Look " + (saved.length - i),
        why: pos
          .map((v, k) => wardrobe[k][v]?.name)
          .filter(Boolean)
          .join(" · "),
      };
    });
  }
  if (!looks.length) {
    target.innerHTML = '<p class="empty">กด “บันทึกลุค” เพื่อเก็บชุดที่ชอบ</p>';
    return;
  }
  target.className = "looks";
  target.innerHTML = looks
    .map(
      ({ pos, title, why }) =>
        `<div class="look">${model(pos)}<h3>${escape(title)}</h3><p>${escape(why)}</p><button class="btn primary" onclick="applyLook([${pos}])">ลองชุดนี้</button></div>`,
    )
    .join("");
}
$("modal").addEventListener("close", () => request?.abort());
function applyLook(o) {
  const wear = o[JACKET] >= 0 && ids[JACKET].length > 0;
  if (!wear) o[JACKET] = outfit[JACKET];
  locks = locks.map((locked, k) => locked && o[k] === outfit[k] && (k !== JACKET || wear === jacketOn));
  jacketOn = wear;
  tracks = [];
  outfit = o;
  $("modal").close();
  render();
}
function tip() {
  return locks.some(Boolean)
    ? "ให้ AI จัดลุคใหม่โดยเก็บชิ้นที่ล็อกไว้ หรือกด Spin เพื่อสุ่มชิ้นที่เหลือ"
    : "ลองล็อกชิ้นที่ชอบ แล้วให้ AI เลือกเสื้อผ้าที่เข้ากันจากตู้ของคุณ";
}
function render() {
  if (!tracks.length) drawWheels();
  else resizeWheel();
  $("save").innerHTML =
    savedIndex() >= 0
      ? ic("bookmark-check") + " บันทึกแล้ว"
      : ic("bookmark") + " บันทึกลุค";
  $("controls").innerHTML = outfit
    .map((v, k) =>
      isProp(k) || ids[k].length < 2 || (k === 0 && jacketOn) || (k === JACKET && !jacketOn)
        ? ""
        : [-1, 1]
            .map(
              (d) =>
                `<button style="--y:${[33, 65, 90, 0, 0, 0, 33][k]}%" class="circle arrow ${d > 0 ? "next" : ""}" aria-label="${groups[k]}${d > 0 ? "ถัดไป" : "ก่อนหน้า"}" onclick="${locks[k] ? "lock(" + k + ")" : "pick(" + k + "," + (v + d) + ")"}">${ic(locks[k] ? "lock" : d > 0 ? "chevron-right" : "chevron-left")}</button>`,
            )
            .join(""),
    )
    .join("");
  $("left").innerHTML =
    `<div class="row"><h2>ชุดที่เลือก</h2><span class="count">${ids.filter((row, k) => row.length && (k !== JACKET || jacketOn)).length} ชิ้น</span></div>` +
    outfit
      .map((v, k) =>
        !ids[k].length || (k === JACKET && !jacketOn)
          ? ""
          : `<div class="item"><button onclick="choose(${k})"><span class="thumb">${item(k, v)}</span><span><small class="muted">${groups[k]} ${label(k, v)}</small><b>${names[k][v]}</b><small class="small"><i class="swatch" style="background:${colors[k][v]}"></i>${tones[k][v]}</small></span></button><button aria-label="ล็อก${groups[k]}" class="lock ${locks[k] ? "locked" : ""}" onclick="lock(${k})">${ic(locks[k] ? "lock" : "lock-open")}</button></div>`,
      )
      .join("") +
    (ids[JACKET].length ? `<button class="btn" style="width:100%;margin:10px 0" onclick="toggleJacket()">${ic(jacketOn ? "x" : "shirt")} ${jacketOn ? "ถอดแจ็กเก็ต" : "ใส่แจ็กเก็ตทับ"}</button>` : "") +
    `<div class="note">AI = ภาพสร้างใหม่จากข้อมูลสินค้า รายละเอียดอาจต่างจากของจริง</div><div class="stylist"><h3>${ic("sparkles")} AI Stylist</h3><p>${tip()}</p><button onclick="show(1)">ขอลุคแนะนำ ${ic("arrow-up-right")}</button></div>`;
  $("right").innerHTML =
    `<div class="row"><h2>ตู้เสื้อผ้า</h2><span class="muted">${wardrobe.flat().length} ชิ้น</span></div><div class="tabs">` +
    groups
      .map(
        (g, k) =>
          `<button class="${k === tab ? "on" : ""}" onclick="choose(${k})">${g}</button>`,
      )
      .join("") +
    `<button class="mobile" aria-label="ล็อกชิ้นปัจจุบัน" onclick="lock(${tab})">${ic(locks[tab] ? "lock" : "lock-open")}</button></div><div class="grid">` +
    names[tab]
      .map(
        (s, i) =>
          `<button class="product ${i === outfit[tab] ? "selected" : ""}" onclick="pick(${tab},${i})"><span class="box">${item(tab, i)}${label(tab, i)}${outfit[tab] === i ? '<span class="check">' + ic("check") + "</span>" : ""}</span><span class="caption">${s}<i class="swatch" style="background:${colors[tab][i]}"></i></span></button>`,
      )
      .join("") +
    "</div>";
  const grid = document.querySelector(".grid"),
    sel = grid.querySelector(".selected");
  if (!sel) {
    grid.innerHTML = "<p class=empty>เพิ่มรูปในคลังของก่อน</p>";
    return;
  }
  if (grid.scrollHeight > grid.clientHeight)
    grid.scrollTop = Math.max(
      0,
      sel.offsetTop - grid.offsetTop - grid.clientHeight / 3,
    );
  if (grid.scrollWidth > grid.clientWidth)
    grid.scrollLeft = sel.offsetLeft - grid.offsetLeft - 10;
}
$("nav").innerHTML = ["ห้องแต่งตัว", "AI Stylist", "Lookbook"]
  .map(
    (s, i) =>
      `<button class="${i ? "" : "on"}" onclick="${i ? "show(" + i + ")" : "window.scrollTo(0,0)"}">${ic(["shirt", "sparkles", "book-heart"][i])}${s}</button>`,
  )
  .join("");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("stage").classList.remove("zoom");
});

Object.assign(window, {
  show,
  saveLook,
  zoom,
  reset,
  shuffle,
  pick,
  lock,
  toggleJacket,
  choose,
  applyLook,
});
init().catch(() => {
  $("loading").hidden = false;
  $("loading").innerHTML =
    'เปิดตู้ไม่ได้ <button onclick="location.reload()">ลองอีกครั้ง</button>';
});
