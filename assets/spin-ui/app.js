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
const groups = ["เสื้อ", "กางเกง", "รองเท้า", "เข็มขัด", "นาฬิกา", "ถุงเท้า"];
const ROWS = groups.length; // rows 3-5 (belt, watch, socks) are props beside the top: no stage arrows or drag
const storageKey = "mybase.spin.looks.v1";
let wardrobe,
  ids,
  names,
  colors,
  tones,
  outfit = [0, 0, 0, 0, 0, 0],
  tab = 0,
  locks = [false, false, false, false, false, false],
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
  // belt, watch and socks rows end with an empty slot ("ไม่ใส่"), so a look can go without them and Spin sometimes leaves them off
  wardrobe = wardrobe.map((row, k) => (k > 2 && row.length ? [...row, null] : row));
  if (!wardrobe.some((row) => row.length)) {
    $("loading").innerHTML =
      'ยังไม่มีเสื้อ กางเกง หรือรองเท้าที่มีรูป<br><a href="/">กลับไปเพิ่มรูปในคลังของ</a>';
    return;
  }
  const rows = (fn, none) => wardrobe.map((row) => row.map((it) => (it ? fn(it) : none)));
  ids = rows((it) => it.id, null);
  names = rows((it) => escape(it.crop?.title || it.name || "ไม่มีชื่อ"), "ไม่ใส่");
  colors = rows((it) => it.crop?.color || "#dddcd6", "transparent");
  tones = rows((it) => escape(it.brand || it.color), "");
  tab = ids.findIndex((row) => row.length);
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data)) saved = data.filter((o) => restore(ids, o));
  } catch {}
  const all = wardrobe.flat().filter(Boolean),
    generated = all.filter((it) => it.crop?.ai).length;
  document.querySelector(".title p").textContent =
    `รูปจากตู้ ${all.length - generated} ชิ้น · ภาพจำลอง AI ${generated} ชิ้น`;
  $("pictures").innerHTML =
    (generated
      ? '<image id="atlas" width="1122" height="1402" href="/spin-ui/looks.png"/>'
      : "") +
    wardrobe
      .map((row, k) => row.map((it, i) => (it ? picture(it, k, i) : "")).join(""))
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
  if (k > 2 && !wardrobe[k][i])
    return '<svg class="art" viewBox="0 0 100 100"><circle cx="50" cy="50" r="22" fill="none" stroke="#b9b7ad" stroke-width="3"/><path d="M35 65 65 35" stroke="#b9b7ad" stroke-width="3"/></svg>';
  return (
    '<svg class="art" viewBox="0 0 100 100">' +
    photo(k, i, 1, 1, 98, 98) +
    "</svg>"
  );
}
function piece(k, i) {
  const short = k === 1 && /ขาสั้น|shorts/i.test(wardrobe[k][i]?.name);
  // belt and watch stand together in the free space right of the top and above the faded neighbours, not on the clothes (owner's ask, Dec 23)
  return photo(
    k,
    i,
    [9, 26, 62, 286, 312, 0][k],
    short ? 306 : [26, 266, 636, 360, 228, 112][k],
    [302, 268, 196, 128, 84, 78][k],
    short ? 250 : [288, 340, 100, 90, 130, 104][k],
  );
}
function figure() {
  return (
    '<svg class="man" viewBox="0 0 320 740">' +
    [2, 1, 0, 3, 4, 5]
      .map((k) => {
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
    [2, 1, 0, 3, 4, 5].map((k) => piece(k, o[k])).join("") +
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
  locks[k] = !locks[k];
  render();
  msg((locks[k] ? "ล็อก" : "ปลดล็อก") + groups[k] + "แล้ว");
}
function reset() {
  outfit = Array(ROWS).fill(0);
  locks.fill(false);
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
// gear click each time a piece passes the middle while sliding or spinning, made in code (owner's ask, Dec 23)
let audio = null,
  sound = localStorage.getItem("spin-sound") !== "off";
const ticked = [],
  lastTick = [];
function tick(k) {
  if (!sound || !audio || audio.state !== "running") return;
  const now = audio.currentTime;
  if (now - (lastTick[k] || 0) < 0.035) return;
  lastTick[k] = now;
  // gear / ratchet tooth: a sharp metallic click, then a softer second click as the pawl drops
  click(now, [3200, 2900, 2600, 3400, 3500, 3300][k], 0.22);
  click(now + 0.014, [2200, 2000, 1800, 2400, 2500, 2300][k], 0.09);
}
let noise = null;
function click(at, freq, vol) {
  if (!noise) {
    noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.02), audio.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  const n = audio.createBufferSource(),
    f = audio.createBiquadFilter(),
    g = audio.createGain();
  n.buffer = noise;
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 6;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.018);
  n.connect(f).connect(g).connect(audio.destination);
  n.start(at);
  n.stop(at + 0.02);
}
function wake() {
  // browsers only allow sound after the first tap or click
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (A) audio = new A();
  }
  if (audio && audio.state === "suspended") audio.resume();
}
document.addEventListener("pointerdown", wake, { capture: true });
document.addEventListener("keydown", wake, { capture: true });
const SOUND_ON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/></svg>',
  SOUND_OFF = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>';
function soundButton(b) {
  b.innerHTML = sound ? SOUND_ON : SOUND_OFF;
  b.setAttribute("aria-label", sound ? "ปิดเสียง" : "เปิดเสียง");
}
{
  const acts = document.querySelector(".stage .actions");
  if (acts) {
    const b = document.createElement("button");
    b.className = "circle";
    b.id = "sound";
    soundButton(b);
    b.onclick = () => {
      sound = !sound;
      localStorage.setItem("spin-sound", sound ? "on" : "off");
      soundButton(b);
      if (sound) {
        wake();
        tick(0);
      }
    };
    acts.prepend(b);
  }
}
function place(k, x) {
  const r = Math.round(x);
  if ((drag || busy) && ticked[k] !== undefined && r !== ticked[k]) tick(k);
  ticked[k] = r;
  const y = [180, 435, 686, 405, 293, 164][k],
    px = [160, 160, 160, 350, 354, 39][k], // props turn around their own middle
    small = k > 2; // belt and watch stand beside the outfit like props and turn in place
  tracks[k].forEach((node, i) => {
    let d = i - x;
    d -= tracks[k].length * Math.round(d / tracks[k].length);
    const a = Math.abs(d);
    node.dataset.depth = a;
    if (a >= (small ? 1 : 1.65)) {
      node.style.display = "none";
      return;
    }
    node.style.display = "";
    let side = Math.min(a, 1),
      s = 1 - 0.41 * side;
    let dx = ((small ? 0.35 : 1) * pitch * Math.sin(d * 0.82)) / Math.sin(0.82),
      dy = small ? 0 : (k === 0 ? -1 : 1) * (k === 2 ? 9 : 38) * d * d;
    node.setAttribute(
      "transform",
      "translate(" +
        (px + dx) +
        " " +
        (y + dy) +
        ") rotate(" +
        (d * [-17, 15, 8, 0, 0, 0][k] + [0, 0, 0, -9, 8, -6][k]) + // props lean a little, like a styled flat-lay
        ") scale(" +
        s +
        ") translate(" + -px + " -" +
        y +
        ")",
    );
    node.style.opacity = small ? 1 - side : (1 - 0.57 * side) * Math.min(1, (1.65 - a) / 0.65);
  });
  // the piece nearest the middle is drawn last, so the faded pieces waiting at the sides stay behind it
  const order = [...tracks[k]].sort((p, q) => q.dataset.depth - p.dataset.depth);
  const parent = tracks[k][0]?.parentNode;
  if (parent && order.some((n, i) => parent.children[i] !== n)) order.forEach((n) => parent.appendChild(n));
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
  let to = outfit.map((x, k) => spinTarget(x, ids[k].length, locks[k], k));
  if (to.every((v, k) => v === outfit[k]))
    return msg("ไม่มีชิ้นอื่นให้สุ่มในแถวที่ปลดล็อก");
  run([...outfit], to, [1650, 2250, 2850, 1950, 2550, 2350], true);
}
stage.addEventListener("pointerdown", (e) => {
  if (e.button || !e.isPrimary || busy || drag || e.target.closest("button"))
    return;
  const r = stage.getBoundingClientRect(),
    y = (e.clientY - r.top) / r.height,
    k = y < 0.48 ? 0 : y < 0.8 ? 1 : 2;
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
function savedIndex() {
  const key = JSON.stringify(selection(ids, outfit));
  return saved.findIndex((o) => JSON.stringify(o) === key);
}
function saveLook() {
  const index = savedIndex(),
    next = saved.slice();
  if (index < 0) next.unshift(selection(ids, outfit));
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
        .filter((it, i) => it && (!locks[k] || i === outfit[k]))
        .slice(0, 80)
        .map((it) => [it.id, it.name, it.color, it.brand]),
    );
    const prompt =
      'แนะนำชุดภาษาไทยไม่เกิน 3 ชุดที่ต่างกัน เลือกหนึ่ง id ต่อแถวที่มีข้อมูล (เสื้อ กางเกง รองเท้า เข็มขัด นาฬิกา ถุงเท้า) ใช้เฉพาะ id ที่ให้ ตอบ JSON {"outfits":[{"title":"ชื่อลุค","why":"เหตุผลสั้น ๆ","items":["id"]}]} ข้อมูลแต่ละชิ้นคือ id ชื่อ สี ยี่ห้อ: ' +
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
  locks = locks.map((locked, k) => locked && o[k] === outfit[k]);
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
  $("controls").innerHTML = ""; // no stage arrows: swipe or drag a row to change it (owner's ask, Dec 23)
  $("left").innerHTML =
    `<div class="row"><h2>ชุดที่เลือก</h2><span class="count">${outfit.filter((v, k) => wardrobe[k][v]).length} ชิ้น</span></div>` +
    outfit
      .map((v, k) =>
        !ids[k].length
          ? ""
          : `<div class="item"><button onclick="choose(${k})"><span class="thumb">${item(k, v)}</span><span><small class="muted">${groups[k]} ${label(k, v)}</small><b>${names[k][v]}</b><small class="small"><i class="swatch" style="background:${colors[k][v]}"></i>${tones[k][v]}</small></span></button><button aria-label="ล็อก${groups[k]}" class="lock ${locks[k] ? "locked" : ""}" onclick="lock(${k})">${ic(locks[k] ? "lock" : "lock-open")}</button></div>`,
      )
      .join("") +
    `<div class="note">AI = ภาพสร้างใหม่จากข้อมูลสินค้า รายละเอียดอาจต่างจากของจริง</div><div class="stylist"><h3>${ic("sparkles")} AI Stylist</h3><p>${tip()}</p><button onclick="show(1)">ขอลุคแนะนำ ${ic("arrow-up-right")}</button></div>`;
  $("right").innerHTML =
    `<div class="row"><h2>ตู้เสื้อผ้า</h2><span class="muted">${wardrobe.flat().filter(Boolean).length} ชิ้น</span></div><div class="tabs">` +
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
  choose,
  applyLook,
});
init().catch(() => {
  $("loading").hidden = false;
  $("loading").innerHTML =
    'เปิดตู้ไม่ได้ <button onclick="location.reload()">ลองอีกครั้ง</button>';
});
