// A 64×64 RGB crop becomes a compact silhouette and colour signature.
// Nothing from outside the two selected regions enters this matcher.
export type Method = "names" | "sprites" | "hybrid" | "nuzlocke";
export type Sample = { id: number; side: number; key: string };
export const visual = (mode: Method, side: number) =>
  mode === "sprites" ||
  mode === "hybrid" ||
  (mode === "nuzlocke" && side === 0);
export const textual = (mode: Method, side: number) =>
  mode === "names" || mode === "hybrid" || (mode === "nuzlocke" && side === 1);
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
export function signature(rgb: Uint8Array) {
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
export function unpackRGB(raw: string) {
  if (raw.length !== 16384) return "";
  const bytes = atob(raw);
  return signature(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
}
export function similarity(a: string, b: string) {
  if (!a || a.length !== b.length) return 0;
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
  if (!overlap) return 0;
  return Math.max(
    0,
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
