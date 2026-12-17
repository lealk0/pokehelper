import fs from "node:fs";
import { PNG } from "pngjs";
import { unzipSync } from "fflate";
import { iconKey } from "../src/team.ts";
let result = [];
for (let i = 0; i < 26; i++) {
  const files = unzipSync(fs.readFileSync("public/art/" + i + ".zip"));
  for (const m of Object.values(JSON.parse(Buffer.from(files["index.json"])))) {
    const png = PNG.sync.read(Buffer.from(files[m.id + ".png"]));
    let l = m.w,
      t = m.h,
      r = 0,
      b = 0;
    for (let y = 0; y < m.h; y++)
      for (let x = 0; x < m.w; x++)
        if (png.data[(y * png.width + x) * 4 + 3] > 128) {
          l = Math.min(l, x);
          t = Math.min(t, y);
          r = Math.max(r, x);
          b = Math.max(b, y);
        }
    const square = new Uint8ClampedArray(48 * 48 * 4);
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) {
        const idx =
          ((t + Math.floor((y * (b + 1 - t)) / 48)) * png.width +
            l +
            Math.floor((x * (r + 1 - l)) / 48)) *
          4;
        square.set(png.data.subarray(idx, idx + 4), 4 * (y * 48 + x));
      }
    result.push(iconKey(square));
  }
}
console.log(result.length, result.filter(Boolean).length);
fs.writeFileSync("src/gallery.json", JSON.stringify(result) + "\n");
