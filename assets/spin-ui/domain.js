export const categories = [
  ["top", "shirt", "outer"],
  ["bottom", "jeans"],
  ["shoes"],
  ["belt"],
  ["watch"],
  ["socks"],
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
  // null = nothing worn in that row: the "ไม่ใส่" slot of a prop row, or the first piece where a row has none
  const positions = look.map((id, k) => (id === null || !ids[k].length ? Math.max(0, ids[k].indexOf(null)) : ids[k].indexOf(id)));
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
          : k > 2 // belt, watch, socks are optional: left out of a suggestion means "ไม่ใส่"
            ? ((i) => (i >= 0 ? i : Math.max(0, row.indexOf(null))))(row.findIndex((id) => id !== null && entry.items.includes(id)))
            : row.findIndex((id) => entry.items.includes(id)),
    );
    if (pos.includes(-1)) continue;
    found.set(pos.join(","), {
      pos,
      title: String(entry.title || "ชุดแนะนำ").slice(0, 60),
      why: String(entry.why || "").slice(0, 350),
    });
    if (found.size === 3) break;
  }
  return [...found.values()];
}
