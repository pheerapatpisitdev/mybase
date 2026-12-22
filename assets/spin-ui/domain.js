export const categories = [
  ["top", "shirt"],
  ["bottom", "jeans"],
  ["shoes"],
  ["belt"],
  ["watch"],
  ["socks"],
  ["outer"], // jacket: a layer over the top, optional
];
export const wrap = (i, n) => (n ? ((i % n) + n) % n : 0);
export function spinTarget(current, count, locked, row) {
  if (locked || count < 2) return current;
  const turns = Math.ceil((12 + 4 * row) / count);
  return current + count * turns + 1 + Math.floor(Math.random() * (count - 1));
}
export function selection(ids, outfit) {
  return outfit.map((v, k) => ids[k][v] ?? null);
}
export function restore(ids, look) {
  if (!Array.isArray(look) || ![3, ids.length].includes(look.length) || !look.some(Boolean))
    return null;
  look = ids.map((_, k) => look[k] ?? null); // looks saved before belts and watches have 3 slots
  const positions = look.map((id, k) => (id === null || !ids[k].length ? 0 : ids[k].indexOf(id)));
  return positions.includes(-1) ? null : positions;
}
export function suggestions(ids, locked, selected, result) {
  const options = Array.isArray(result) ? result : result?.outfits;
  const found = new Map();
  for (const entry of Array.isArray(options) ? options : []) {
    if (!Array.isArray(entry?.items)) continue;
    const pos = ids.map((row, k) =>
      !row.length
        ? 0
        : locked[k]
          ? selected[k]
          : row.findIndex((id) => entry.items.includes(id)),
    );
    // belts, watches and socks may be left out (keep the current one); a look without a jacket has -1 there
    for (let k = 3; k < pos.length; k++)
      if (pos[k] === -1 && k !== 6) pos[k] = selected[k];
    if (pos.slice(0, 3).includes(-1)) continue;
    found.set(pos.join(","), {
      pos,
      title: String(entry.title || "ชุดแนะนำ").slice(0, 60),
      why: String(entry.why || "").slice(0, 350),
    });
    if (found.size === 3) break;
  }
  return [...found.values()];
}
