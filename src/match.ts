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

export type Reading = {
  form?: Reading;
  choice?: BattleChoice;
  candidate: number;
  since: number;
  id: number;
  seen: number;
};
export const empty = (): Reading => ({
  candidate: 0,
  since: 0,
  id: 0,
  seen: 0,
});
// Each side receives only distinct frames. A gap in OCR is common during animations.
export function advance(
  before: Reading,
  id: number | null,
  now = performance.now(),
): Reading {
  if (id === null) return before;
  const current = now - before.seen < 2000 ? before.id : 0;
  const pending = now - before.since < 1800 ? before.candidate : 0;
  if (!id) {
    if (current === before.id && pending === before.candidate) return before;
    return { ...before, id: current, candidate: pending };
  }
  if (id === current || id === pending)
    return { id, seen: now, candidate: 0, since: 0 };
  return { id: current, seen: before.seen, candidate: id, since: now };
}

export function advanceBattle(before: Reading, id: number | null, now: number, style: number) {
  const next = advance(before, id, now);
  if (isTie(next.id)) return { ...next, choice: before.id === next.id ? before.choice : undefined };
  if (next.choice) return { ...next, choice: undefined };
  if (id === null) return before;
  if (!style && !before.form) return next;
  // Base forms also have a nonzero key. A single uncertain crop cannot
  // turn a regional form back into its base species.
  const form = advance(before.form ?? empty(), id ? style : 0, now);
  if ((!next.id && !next.candidate) || (!style && id && next.id === id && before.id !== id))
    return { ...next, form: undefined };
  return { ...next, form };
}

// Never expose a negative detector token to a Pokédex lookup.
export const MEGA_CHOICE = -1;
export const tieOptions = {
  [-1]: [380,381], [-2]: [841,842], [-3]: [10219,10228],
} as const;
export type BattleChoice = (typeof tieOptions)[keyof typeof tieOptions][number];
export function isTie(id: number): id is keyof typeof tieOptions {
  return id === -1 || id === -2 || id === -3;
}
export function resolveMega(signal: Reading): Reading {
  if (!isTie(signal.id)) return signal;
  const options: readonly number[] = tieOptions[signal.id];
  const key = signal.choice;
  if (!key || !options.includes(key)) return empty();
  const form = {380:10062,381:10063,841:10216,842:10217,10219:10219,10228:10228}[key];
  return { ...signal, id: key >= 10000 ? 849 : key, form: {
    ...empty(), id: form, seen: signal.seen,
  }};
}
