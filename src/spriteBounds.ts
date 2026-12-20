// Union of visible pixels in one direction, in frame-local coordinates.
// Preserve movement between frames and cap the scale of wide silhouettes.
export function spriteBounds(rgba: Uint8ClampedArray, w: number, h: number, frames: number) {
  let left = w, top = h, right = -1, bottom = -1;
  const stride = w * frames;
  for (let y = 0; y < h; y++) {
    for (let col = 0; col < stride; col++) {
      if (!rgba[4 * (y * stride + col) + 3]) continue;
      const x = col % w;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return { x: 0, y: 0, width: w, height: h, pad: 0 };
  const width = right - left + 1, height = bottom - top + 1;
  const pad = Math.max(0, Math.round((width / 1.45 - height) / 2));
  return { x: left, y: top, width, height, pad };
}
