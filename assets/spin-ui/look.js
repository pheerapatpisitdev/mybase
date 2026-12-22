// Look · a magazine-style flat-lay of one whole outfit, separate from Spin.
// Layout "mag": full-length editorial (jacket open over the shirt, trousers below, shoes beside).
// Layout "flat": top-down grid (top upper-left, trousers right, shoes lower-left, watch and belt scattered).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// rows of the look: inner top, jacket (may be none), trousers, shoes, belt, watch
const ROWS = [
  { key: "top", cats: ["top", "shirt"], label: "เสื้อ" },
  { key: "outer", cats: ["outer"], label: "แจ็กเก็ต", optional: true },
  { key: "bottom", cats: ["bottom", "jeans"], label: "กางเกง" },
  { key: "shoes", cats: ["shoes"], label: "รองเท้า" },
  { key: "belt", cats: ["belt"], label: "เข็มขัด", optional: true },
  { key: "watch", cats: ["watch"], label: "นาฬิกา", optional: true },
];
let rows = [], pick = [], layout = localStorage.getItem("look-layout") || "mag", no = 1;

async function fingerprint(path) {
  if (!crypto.subtle) return "";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(path));
  return Array.from(new Uint8Array(b).slice(0, 12), (n) => n.toString(16).padStart(2, "0")).join("");
}
async function init() {
  const [{ items }, crops] = await Promise.all([
    fetch("/api/spin").then((r) => r.json()),
    fetch("/spin-ui/crops.json").then((r) => r.json()).catch(() => ({})),
  ]);
  const usable = items.filter((it) => typeof it.id === "string" && /^\/p\/[a-f0-9]{32}$/.test(it.photo));
  await Promise.all(usable.map(async (it) => (it.crop = crops[await fingerprint(it.photo)])));
  rows = ROWS.map((r) => usable.filter((it) => r.cats.includes(it.cat)));
  await Promise.all(rows.flat().filter((it) => !it.crop).map(tighten));
  if (!rows[0].length && !rows[1].length) {
    $("loading").innerHTML = 'ยังไม่มีเสื้อที่มีรูป<br><a href="/">กลับไปเพิ่มรูปในคลังของ</a>';
    return;
  }
  const ai = rows.flat().some((it) => it.crop?.ai);
  $("defs").innerHTML =
    (ai ? '<image id="atlas" width="1122" height="1402" href="/spin-ui/looks.png"/>' : "") +
    rows.map((row, k) => row.map((it, i) => def(it, k, i)).join("")).join("");
  $("loading").hidden = true;
  document.querySelector("main").hidden = false;
  shuffle();
}
// same cut-outs as Spin: traced outline, AI picture from the sheet, or the automatic background-free copy
function def(it, k, i) {
  const id = `q${k}-${i}`, c = it.crop;
  if (!c) return `<image id="${id}" width="100" height="100" preserveAspectRatio="xMidYMid meet" href="${/^\/c\/[a-f0-9]{32}$/.test(it.cut || "") ? it.cut : it.photo}"/>`;
  const [x, y, w, h] = c.box;
  const mask = c.ai ? `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>` : `<polygon points="${c.points}"/>`;
  const body = c.ai ? '<use href="#atlas"/>' : `<image x="${296 * Math.floor(x / 296)}" y="${389 * Math.floor(y / 389)}" width="296" height="292" href="${it.photo}"/>`;
  return `<clipPath id="m${id}">${mask}</clipPath><g id="${id}" clip-path="url(#m${id})">${body}</g>`;
}
// Pictures without a traced or AI crop (the automatic cut-outs) have empty margins: find where the piece really is,
// so every piece can be drawn at its real size. Transparent pictures go by alpha, white-background ones by colour.
function tighten(it) {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => {
      try {
        const W = 96, H = Math.max(1, Math.round((96 * img.naturalHeight) / img.naturalWidth));
        const c = document.createElement("canvas");
        c.width = W; c.height = H;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        let clear = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] < 24) clear++;
        const byAlpha = clear > W * H * 0.05;
        let x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            const on = byAlpha ? d[i + 3] >= 24 : !(d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238);
            if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
        if (x1 > x0 && y1 > y0) {
          const s = 100 / Math.max(W, H), ox = (100 - W * s) / 2, oy = (100 - H * s) / 2;
          it.tight = [ox + x0 * s, oy + y0 * s, (x1 - x0 + 1) * s, (y1 - y0 + 1) * s].map((n) => +n.toFixed(2));
        }
      } catch {}
      done();
    };
    img.onerror = () => done();
    img.src = /^\/c\/[a-f0-9]{32}$/.test(it.cut || "") ? it.cut : it.photo;
  });
}
// Real size in cm of each row (top, jacket, trousers, shoes, belt, watch) and the side it is measured on.
// Belt and watch are drawn a little larger than life so they read as props (owner's ask, Dec 23).
const REAL = [["h", 74], ["h", 72], ["h", 104], ["w", 36], ["w", 50], ["h", 32]];
const boxOf = (it) => it.tight || it.crop?.box || [0, 0, 100, 100];
function realSize(k) {
  const it = rows[k][pick[k]];
  return k === 2 && /ขาสั้น|shorts/i.test(it.name || "") ? ["h", 52] : REAL[k];
}
// width and height in page units of the chosen piece in row k, at ppc page units per cm
function size(k, ppc) {
  const b = boxOf(rows[k][pick[k]]), [side, cm] = realSize(k);
  const s = (cm * ppc) / (side === "h" ? b[3] : b[2]);
  return [b[2] * s, b[3] * s];
}
// one piece at its real size: centred on cx, top edge at top, turned by deg, with a soft shadow
function put(k, cx, top, ppc, deg = 0) {
  if (!has(k)) return "";
  const b = boxOf(rows[k][pick[k]]), [w, h] = size(k, ppc), x = cx - w / 2;
  return `<g transform="rotate(${deg} ${cx} ${top + h / 2})" filter="url(#soft)"><svg overflow="hidden" viewBox="${b.join(" ")}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"><use href="#q${k}-${pick[k]}"/></svg></g>`;
}
const tall = (k, ppc) => (has(k) ? size(k, ppc)[1] : 0);
const has = (k) => pick[k] >= 0 && rows[k][pick[k]];
function title() {
  const top = has(1) ? rows[1][pick[1]] : rows[0][pick[0]];
  return top?.crop?.title || top?.name || "Look";
}
// plain SVG text, wrapped by words, so the page also looks right when saved as a picture
function lines(text, max, n) {
  const out = [];
  for (const w of String(text).split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= max) out[out.length - 1] = last + " " + w;
    else out.push(w.length > max ? w.slice(0, max - 1) + "…" : w);
  }
  if (out.length > n) out.length = n, (out[n - 1] = out[n - 1].replace(/…?$/, "…"));
  return out;
}
function textBlock(x, y, gap, cls, list) {
  return `<text class="${cls}">` + list.map((l, i) => `<tspan x="${x}" y="${y + i * gap}">${esc(l)}</tspan>`).join("") + "</text>";
}
function caption() {
  return [1, 0, 2, 3].filter(has).map((k) => rows[k][pick[k]].crop?.title || rows[k][pick[k]].name);
}
// A: tall editorial page. The shirt sits a little higher and longer than the jacket, so its collar and cuffs show.
function magazine() {
  // 3 page units per cm; trousers start where the waist sits, about 70% down the top
  const P = 3, jacket = has(1), pantsTop = 58 + 0.7 * Math.max(tall(0, P), jacket ? 12 + tall(1, P) : 0);
  return (
    `<rect width="360" height="640" fill="#f2ede2"/>` +
    `<text x="22" y="40" class="mast">mYBase</text><line x1="22" y1="54" x2="338" y2="54" class="rule"/>` +
    `<text x="22" y="84" class="no">No.${no}</text>` +
    textBlock(22, 120, 30, "head", lines(title(), 10, 3)) +
    put(2, 252, pantsTop, P) +
    put(0, 252, 58, P) +
    (jacket ? put(1, 252, 70, P) : "") +
    put(3, 262, Math.min(pantsTop + tall(2, P) - 14, 600 - tall(3, P)), P, -3) +
    put(5, 58, 436, P, -12) +
    put(4, 96, 536, P, 6) +
    textBlock(22, 360, 17, "cap", caption().flatMap((t) => lines(t, 20, 1))) +
    `<line x1="22" y1="620" x2="338" y2="620" class="rule"/><text x="22" y="634" class="foot">WARDROBE STYLE</text>`
  );
}
// B: top-down on linen. Top upper-left, trousers along the right, shoes lower-left, small things scattered.
function flat() {
  const P = 2.9, jacket = has(1);
  return (
    `<rect width="360" height="640" fill="url(#linen)"/>` +
    put(0, 112, 36, P, -3) +
    (jacket ? put(1, 116, 48, P, -3) : "") +
    put(2, 268, 30, P, 3) +
    put(3, 96, 330, P, -14) +
    put(5, 300, 372, P, 10) +
    put(4, 178, 476, P, -6) +
    `<text x="20" y="612" class="foot">mYBase · No.${no}</text>`
  );
}
function render() {
  // draw into #canvas, not the whole <svg>: the <defs> above it hold the pieces, the shadow and the linen
  $("canvas").innerHTML = layout === "mag" ? magazine() : flat();
  document.querySelectorAll("[data-layout]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.layout === layout));
  $("chips").innerHTML = ROWS.map((r, k) => {
    if (!rows[k].length) return "";
    const it = has(k) ? rows[k][pick[k]] : null;
    return `<button class="chip" onclick="next(${k})"><b>${r.label}</b><span>${it ? esc(it.crop?.title || it.name) : "ไม่ใส่"}</span>›</button>`;
  }).join("");
}
const rand = (n) => Math.floor(Math.random() * n);
function shuffle() {
  no = 1 + rand(99);
  pick = rows.map((row, k) => {
    if (!row.length) return -1;
    if (ROWS[k].optional && Math.random() < (k === 1 ? 0.4 : 0.35)) return -1; // jacket or accessory left out now and then
    return rand(row.length);
  });
  if (pick[0] < 0 && pick[1] < 0) pick[0] = rows[0].length ? 0 : -1;
  render();
}
// tap a row to go to the next piece; optional rows also pass through "none"
function next(k) {
  const n = rows[k].length, opt = ROWS[k].optional;
  pick[k] = opt ? (pick[k] + 2) % (n + 1) - 1 : (pick[k] + 1) % n;
  render();
}
function setLayout(l) {
  layout = l;
  localStorage.setItem("look-layout", l);
  render();
}
// setPick lets another page (or a test) open a chosen look: one index per row, -1 for none
function setPick(p) {
  pick = rows.map((row, k) => (Number.isInteger(p[k]) && p[k] < row.length ? p[k] : -1));
  render();
}
Object.assign(window, { shuffle, next, setLayout, setPick });
init().catch(() => ($("loading").textContent = "เปิดไม่สำเร็จ ลองใหม่อีกครั้ง"));
