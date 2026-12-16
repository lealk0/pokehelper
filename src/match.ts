type Entry = { id: number; name: string; es: string };
function clean(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/0/g, "o")
    .replace(/[1il]/g, "i")
    .replace(/[^a-z2]/g, "");
}
function oneEdit(a: string, b: string) {
  if (a.length > b.length) return oneEdit(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1);
}
export function matcher(dex: Entry[]) {
  const index = new Map<string, Set<number>>();
  for (const s of dex)
    for (const name of [s.name, s.es]) {
      const key = clean(name);
      if (!index.has(key)) index.set(key, new Set());
      index.get(key)!.add(s.id);
    }
  return (text: string) => {
    const found = new Set<number>();
    for (let line of text.split(/\n/).slice(0, 4)) {
      line = line
        .trim()
        .replace(/\s*(?:lv\.?|nivel|nv\.?|lvl\.?|[lL]:?)\s*\d+.*$/i, "")
        .trim();
      if (!line || /\d{2,}/.test(line)) continue;
      const raw = clean(line);
      const key =
        raw === "nidoranf" || raw === "nidoranm"
          ? raw
          : clean(line.replace(/[♂♀]\s*$/, ""));
      if (!key || key === "nidoran") continue;
      const exact = index.get(key);
      if (exact) {
        for (const id of exact) found.add(id);
        continue;
      }
      if (key.length < 6 || key.length > 16 || /\s/.test(line)) continue;
      for (const [known, ids] of index)
        if (oneEdit(key, known)) for (const id of ids) found.add(id);
    }
    return found.size === 1 ? [...found][0] : 0;
  };
}
export type Reading = { candidate: number; count: number; id: number };
export const empty = (): Reading => ({ candidate: 0, count: 0, id: 0 });
export function advance(before: Reading, id: number | null): Reading {
  // null is no new frame for this side. Zero means a fresh but unreadable frame.
  if (id === null || (before.id === id && (id !== 0 || before.count === 0)))
    return before;
  if (!id) return empty();
  const count = before.candidate === id ? before.count + 1 : 1;
  return { candidate: id, count, id: count >= 2 ? id : 0 };
}
