// A 64×64 RGB crop becomes a compact silhouette and colour signature.
// Nothing from outside the two selected regions enters this matcher.
export type Method =
  "ai" | "party" | "names" | "sprites" | "hybrid" | "nuzlocke";
export type Sample = { id: number; side: number; key: string };
export const visual = (mode: Method, side: number) =>
  mode === "ai" ||
  mode === "sprites" ||
  mode === "hybrid" ||
  (mode === "nuzlocke" && side === 0);
export const textual = (mode: Method, side: number) =>
  mode === "party" ||
  mode === "names" ||
  mode === "hybrid" ||
  (mode === "nuzlocke" && side === 1);
export function resolveSide(
  mode: Method,
  side: number,
  name: number,
  image: number,
) {
  if (!visual(mode, side)) return name;
  if (!textual(mode, side)) return image;
  return side === 0 ? image || name : name || image;
}
const N = 64;
const G = 14;
function silhouette(rgb: Uint8Array) {
  if (rgb.length !== N * N * 3) return "";
  const diff = (a: number, b: number) =>
    Math.max(
      Math.abs(rgb[a * 3] - rgb[b * 3]),
      Math.abs(rgb[a * 3 + 1] - rgb[b * 3 + 1]),
      Math.abs(rgb[a * 3 + 2] - rgb[b * 3 + 2]),
    );
  // Flood from the border. Reject sharp colour boundaries and retain enclosed pixels.
  const outer = new Uint8Array(N * N),
    queue = new Uint16Array(N * N);
  let size = 0;
  function add(p: number) {
    if (!outer[p]) {
      outer[p] = 1;
      queue[size++] = p;
    }
  }
  for (let i = 0; i < N; i++) {
    add(i);
    add(N * (N - 1) + i);
    add(i * N);
    add(i * N + N - 1);
  }
  for (let i = 0; i < size; i++) {
    const p = queue[i],
      x = p % N;
    if (x && diff(p, p - 1) < 33) add(p - 1);
    if (x < N - 1 && diff(p, p + 1) < 33) add(p + 1);
    if (p >= N && diff(p, p - N) < 33) add(p - N);
    if (p < N * (N - 1) && diff(p, p + N) < 33) add(p + N);
  }
  const mask = new Uint8Array(N * N);
  let left = N,
    top = N,
    right = 0,
    bottom = 0,
    count = 0,
    edges = 0;
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      const p = y * N + x;
      if (
        outer[p] ||
        outer[p - 1] + outer[p + 1] + outer[p - N] + outer[p + N] >= 3
      )
        continue;
      mask[p] = 1;
      count++;
      if (diff(p, p + 1) > 48 || diff(p, p + N) > 48) edges++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  const w = right - left + 1,
    h = bottom - top + 1;
  if (count < 110 || count > 3500 || w < 10 || h < 10 || edges < 18) return "";
  const sums = new Uint32Array(G * G * 5);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const p = y * N + x,
        k =
          (Math.floor(((y - top) * G) / h) * G +
            Math.floor(((x - left) * G) / w)) *
          5;
      sums[k]++;
      if (!mask[p]) continue;
      sums[k + 1]++;
      for (let c = 0; c < 3; c++) sums[k + 2 + c] += rgb[p * 3 + c];
    }
  let data = String.fromCharCode(Math.round((255 * w) / (w + h)));
  for (let k = 0; k < sums.length; k += 5) {
    const n = sums[k + 1];
    data += String.fromCharCode(
      Math.round((255 * n) / (sums[k] || 1)),
      ...[2, 3, 4].map((c) => Math.round(sums[k + c] / (n || 1))),
    );
  }
  return btoa(data);
}
// 0.6 templates only have the normalized silhouette. New ones append a fixed
// 16x16 grid of colour means and edge strength. An overlay can shift the
// bounding box of a silhouette, but leaves unaffected tiles in the same place.
const legacySize = 1 + G * G * 4;
const tiles = 16;
export type Exclusions = number[][];
export function signature(rgb: Uint8Array, ignore: Exclusions = []) {
  if (rgb.length !== 12288) return "";
  const shape = ignore.length ? "" : silhouette(rgb);
  let grid = "",
    features = 0;
  for (let y = 0; y < tiles; y++)
    for (let x = 0; x < tiles; x++) {
      if (
        ignore.some(
          ([l, t, r, b]) =>
            x + 1 > l * tiles &&
            y + 1 > t * tiles &&
            x < r * tiles &&
            y < b * tiles,
        )
      ) {
        grid += String.fromCharCode(0, 0, 0, 255);
        continue;
      }
      const sum = [0, 0, 0];
      let contrast = 0;
      for (let yy = 0; yy < 4; yy++)
        for (let xx = 0; xx < 4; xx++) {
          const p = ((4 * y + yy) * N + 4 * x + xx) * 3;
          for (let c = 0; c < 3; c++) {
            const v = rgb[p + c];
            sum[c] += v;
            if (xx) contrast += Math.abs(v - rgb[p + c - 3]);
            if (yy) contrast += Math.abs(v - rgb[p + c - 3 * N]);
          }
        }
      const edge = Math.min(254, Math.round(contrast / 24));
      if (edge >= 24) features++;
      grid += String.fromCharCode(...sum.map((v) => v >> 4), edge);
    }
  if (!shape && features < 10) return "";
  return btoa((shape ? atob(shape) : "\0".repeat(legacySize)) + grid);
}
function partial(a: string, b: string) {
  if (a.length <= legacySize || b.length <= legacySize) return 0;
  let best = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      let total = 0,
        hits = 0,
        quality = 0,
        regions = 0,
        edgeMatches = 0;
      for (let y = 0; y < tiles; y++)
        for (let x = 0; x < tiles; x++) {
          const i = legacySize + 4 * (y * tiles + x),
            e = b.charCodeAt(i + 3);
          if (
            e < 24 ||
            e === 255 ||
            y + dy < 0 ||
            x + dx < 0 ||
            y + dy >= tiles ||
            x + dx >= tiles
          )
            continue;
          const j = i + 4 * (dy * tiles + dx),
            v = a.charCodeAt(j + 3);
          if (v === 255) continue;
          total++;
          if (v < 12) continue;
          const d =
            (Math.abs(a.charCodeAt(j) - b.charCodeAt(i)) +
              Math.abs(a.charCodeAt(j + 1) - b.charCodeAt(i + 1)) +
              Math.abs(a.charCodeAt(j + 2) - b.charCodeAt(i + 2))) /
            3;
          const loss = d + 0.18 * Math.abs(v - e);
          if (loss > 43) continue;
          hits++;
          quality += 1 - loss / 55;
          if (e >= 42 && v >= 28) edgeMatches++;
          regions |= 1 << ((y >> 2) * 4 + (x >> 2));
        }
      // Require independent edges in several areas. A shared UI bar alone
      // or a blank capture must never count as a successful partial match.
      if (
        hits < 12 ||
        edgeMatches < 5 ||
        hits < total * 0.51 ||
        regions.toString(2).split("1").length < 5
      )
        continue;
      best = Math.max(
        best,
        0.54 + (0.34 * hits) / total + (0.12 * quality) / hits,
      );
    }
  return best;
}
export function unpackRGB(raw: string, ignore: Exclusions = []) {
  if (raw.length !== 16384) return "";
  const bytes = atob(raw);
  return signature(
    Uint8Array.from(bytes, (c) => c.charCodeAt(0)),
    ignore,
  );
}
export function similarity(a: string, b: string) {
  if (!a || !b) return 0;
  const local = partial(a, b);
  if (!a.charCodeAt(0) || !b.charCodeAt(0)) return local;
  a = a.slice(0, legacySize);
  b = b.slice(0, legacySize);
  if (a.length !== b.length) return local;
  let overlap = 0,
    union = 0,
    delta = 0;
  for (let i = 1; i < a.length; i += 4) {
    const x = a.charCodeAt(i),
      y = b.charCodeAt(i),
      m = Math.min(x, y);
    overlap += m;
    union += Math.max(x, y);
    if (!m) continue;
    let d = 0;
    for (let j = 1; j <= 3; j++)
      d += Math.abs(a.charCodeAt(i + j) - b.charCodeAt(i + j));
    delta += m * Math.min(1, d / 300);
  }
  if (!overlap) return local;
  return Math.max(
    local,
    1 -
      0.48 * (1 - overlap / union) -
      (0.47 * delta) / overlap -
      (0.15 * Math.abs(a.charCodeAt(0) - b.charCodeAt(0))) / 128,
  );
}
export function compile(samples: Sample[]) {
  const refs = samples.map((s) => ({ ...s, key: atob(s.key) }));
  return (key: string, side: number) => {
    if (!key) return 0;
    const data = atob(key);
    let best = 0,
      next = 0,
      id = 0;
    for (const ref of refs) {
      if (ref.side !== side) continue;
      const score = similarity(data, ref.key);
      if (score > best) {
        if (id !== ref.id) next = best;
        best = score;
        id = ref.id;
      } else if (id !== ref.id) next = Math.max(next, score);
    }
    return best >= 0.81 && best - next >= 0.055 ? id : 0;
  };
}

// Store rectangles in preview coordinates so moving the sprite box does
// not move the overlay. Only intersections affect this side of the battle.
export function relativeMasks([l, t, r, b]: number[], areas: Exclusions) {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return areas
    .map(([x, y, u, v]) => [
      clamp((x - l) / (r - l)),
      clamp((y - t) / (b - t)),
      clamp((u - l) / (r - l)),
      clamp((v - t) / (b - t)),
    ])
    .filter(([x, y, u, v]) => u > x && v > y);
}

export function aiZones(width: number, height: number) {
  const w = Math.min(1, (4 * height) / (3 * width)),
    x = (1 - w) / 2;
  return [
    [x, 0.278, x + w * 0.528, 0.801],
    [x + w * 0.57, 0.074, x + w * 0.96, 0.508],
  ];
}
export function aiSpecies(value: string) {
  const id = Number(value);
  return Number.isInteger(id) && id >= 1 && id <= 1025 ? id : 0;
}
