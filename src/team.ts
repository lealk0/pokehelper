export type Box = number[];
export type Member = { nickname: string; id: number; icon: string };
export type Team = {
  members: Member[];
  area: Box;
  boxes?: Layout;
  known: { icon: string; id: number }[];
};
export const blank = (): Member => ({ nickname: "", id: 0, icon: "" });
export function slots([l, t, r, b]: Box) {
  const box = (x: number, y: number, w: number, h: number) => [
    l + x * (r - l),
    t + y * (b - t),
    l + (x + w) * (r - l),
    t + (y + h) * (b - t),
  ];
  return Array.from({ length: 6 }, (_, i) => {
    const col = (i % 2) * 0.5,
      row = Math.floor(i / 2) * 0.249 + (i % 2 ? 0.039 : 0);
    return {
      name: box(col + 0.178, row + 0.038, 0.24, 0.075),
      sprite: box(col + 0.08, row + 0.023, 0.098, 0.108),
    };
  });
}
export function nick(text: string) {
  return text
    .split("\n")[0]
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*(?:lv\.?|nv\.?|nivel|lvl\.?)\s*\d+.*$/i, "")
    .replace(/[♀♂\s.·]/g, "");
}
export function nicknameID(team: Member[], line: string) {
  const k = nick(line);
  if (!k) return 0;
  const exact = team.filter((m) => nick(m.nickname) === k);
  if (exact.length) return exact.length === 1 ? exact[0].id : 0;
  if (k.length < 3) return 0;
  const fold = (v: string) => v.replace(/[1il]/g, "i").replace(/0/g, "o");
  const similar = team.filter((m) => fold(nick(m.nickname)) === fold(k));
  return similar.length === 1 ? similar[0].id : 0;
}
export function validTeam(rows: Member[]) {
  const used = rows.filter((r) => r.id || r.nickname.trim());
  return (
    used.length > 0 &&
    used.every((r) => r.id > 0 && r.id <= 1025 && nick(r.nickname)) &&
    new Set(used.map((r) => nick(r.nickname))).size === used.length
  );
}
// 6x6 palette map. Remove the green HP panel and ignore the held-item corner.
export function iconKey(data: Uint8ClampedArray) {
  const bins = new Float32Array(36 * 4);
  let count = 0;
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const i = (y * 48 + x) * 4;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (
        data[i + 3] < 120 ||
        (g > r * 1.17 && g > b * 1.13) ||
        (y > 40 && x > 19 && x < 38)
      )
        continue;
      const j = (Math.floor(y / 8) * 6 + Math.floor(x / 8)) * 4;
      bins[j]++;
      bins[j + 1] += r;
      bins[j + 2] += g;
      bins[j + 3] += b;
      count++;
    }
  if (count < 135) return "";
  const result = [];
  for (let j = 0; j < bins.length; j += 4) {
    const n = bins[j];
    result.push(
      Math.round(n * 3),
      ...[1, 2, 3].map((i) => Math.round(bins[j + i] / (n || 1))),
    );
  }
  return btoa(String.fromCharCode(...result));
}
export function iconScore(one: string, two: string) {
  if (!one || !two) return 0;
  const a = atob(one),
    b = atob(two);
  let overlap = 0,
    total = 0,
    colors = 0;
  for (let j = 0; j < a.length; j += 4) {
    const m = Math.min(a.charCodeAt(j), b.charCodeAt(j));
    overlap += m;
    total += Math.max(a.charCodeAt(j), b.charCodeAt(j));
    for (let k = 1; k < 4; k++)
      colors += m * Math.abs(a.charCodeAt(j + k) - b.charCodeAt(j + k));
  }
  return overlap
    ? (0.4 * overlap) / total + 0.6 * Math.max(0, 1 - colors / (overlap * 330))
    : 0;
}
export function identifyIcon(key: string, known: Team["known"]) {
  const scores = new Map<number, number>();
  for (const s of known)
    scores.set(s.id, Math.max(scores.get(s.id) || 0, iconScore(key, s.icon)));
  const [a, b] = Array.from(scores).sort((x, y) => y[1] - x[1]);
  return a && a[1] >= 0.77 && a[1] - (b?.[1] || 0) > 0.055 ? a[0] : 0;
}
export function importParty(text: string): Member[] {
  const parsed = JSON.parse(text).members;
  if (!Array.isArray(parsed) || parsed.length > 6) throw Error("party");
  const rows = parsed.map(({ id, nickname, icon = "" }) => {
    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id > 1025 ||
      typeof nickname !== "string" ||
      !nickname.trim() ||
      nickname.length > 30 ||
      typeof icon !== "string" ||
      (icon !== "" && !/^[A-Za-z0-9+/]{192}$/.test(icon))
    )
      throw Error("member");
    return { id, nickname: nickname.trim(), icon };
  });
  if (!validTeam(rows)) throw Error("duplicate");
  return rows;
}

export type Layout = ReturnType<typeof slots>;
export type Field = "sprite" | "name";
export function editBoxes(
  layout: Layout,
  index: number,
  field: Field,
  delta: Box,
  all: boolean,
) {
  const limit = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));
  return layout.map((pair, i) => {
    if (!all && i !== index) return pair;
    const [x, y, r, b] = pair[field];
    const left = limit(x + delta[0], 0, 0.97),
      top = limit(y + delta[1], 0, 0.97);
    const w = limit(r - x + delta[2], 0.03, 1),
      h = limit(b - y + delta[3], 0.03, 1);
    const l = Math.min(left, 1 - w),
      t = Math.min(top, 1 - h);
    return { ...pair, [field]: [l, t, l + w, t + h] };
  });
}
