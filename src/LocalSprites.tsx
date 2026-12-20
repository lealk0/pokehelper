/// <reference types="vite/client" />
import { useState, useEffect, useRef } from "react";
import { unzipSync, strFromU8 } from "fflate";
import { spriteBounds } from "./spriteBounds";
import bodyIndex from "./fullbody.json";
import formCredits from "./formCredits.txt?raw";
import credits from "./CREDITOS.txt?raw";

type Asset = {
  id: number;
  blob: Blob;
  w: number;
  h: number;
  rows: number;
  times: number[];
  native: boolean;
  fullBody?: boolean;
};
type Pack = Map<number, Asset>;
// Each 40-entry archive is local to the APK and shared by every visible card.
const batches = new Map<number, Promise<Pack>>();
function loadBatch(id: number) {
  const batch = Math.floor((id - 1) / 40);
  const cached = batches.get(batch);
  if (cached) return cached;
  const task = fetch("./art/" + batch + ".zip")
    .then(async (r) => {
      if (!r.ok) throw Error("Missing sprites");
      const files = unzipSync(new Uint8Array(await r.arrayBuffer()));
      const meta: Record<string, Omit<Asset, "blob">> = JSON.parse(
        strFromU8(files["index.json"]),
      );
      const pack: Pack = new Map();
      for (const entry of Object.values(meta)) {
        pack.set(entry.id, {
          ...entry,
          blob: new Blob([new Uint8Array(files[entry.id + (entry.native ? ".gif" : ".png")])], {
            type: entry.native ? "image/gif" : "image/png",
          }),
        });
      }
      return pack;
    })
    .catch((e) => {
      batches.delete(batch);
      throw e;
    });
  batches.set(batch, task);
  if (batches.size > 5) batches.delete(batches.keys().next().value!);
  return task;
}
// Keep the original portraits for team matching and as an offline fallback.
type BodySize = { png: number[]; gif?: number[] };
const bodies: Record<number, BodySize> = bodyIndex;
let bodyFiles: Promise<Record<string, Uint8Array>> | undefined;
async function loadSprite(id: number, animate: boolean): Promise<Asset | undefined> {
  const size = bodies[id];
  if (size) {
    bodyFiles ??= fetch("./art/fullbody.zip").then(async response => {
      if (!response.ok) throw Error("Missing full body sprites");
      return unzipSync(new Uint8Array(await response.arrayBuffer()));
    }).catch(error => {
      bodyFiles = undefined;
      throw error;
    });
    const files = await bodyFiles.catch(() => undefined);
    const native = !!(animate && size.gif && files?.[id + ".gif"]);
    const ext = native ? "gif" : "png";
    const data = files?.[id + "." + ext];
    if (data) {
      const [w,h] = (native && size.gif) || size.png;
      return { id, w, h, rows: 1, times: [100], native, fullBody: true,
        blob: new Blob([new Uint8Array(data)], { type: "image/" + ext }) };
    }
  }
  return (await loadBatch(id)).get(id);
}
const MB = 1024 * 1024;
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("pokehelper-art", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("sprites", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function save(items: Pack, clear = false) {
  const db = await database();
  try {
    return await new Promise<Pack>((resolve, reject) => {
      const tx = db.transaction("sprites", "readwrite");
      const table = tx.objectStore("sprites");
      if (clear) table.clear();
      items.forEach((a) => table.put(a));
      const all = table.getAll();
      tx.oncomplete = () => resolve(new Map(all.result.map((a) => [a.id, a])));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
function path(name: string) {
  if (/__MACOSX|(^|\/)\d{1,5}\/\d{1,5}\//i.test(name)) return null;
  return name.match(
    /(?:^|\/)(\d{1,5})(?:\/(?:idle(?:-anim)?|animdata))?\.(png|webp|gif|xml)$/i,
  );
}
async function unpack(file: File) {
  if (file.size > 64 * MB) throw Error();
  let size = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      const match = path(f.name);
      if (!match || +match[1] < 1 || +match[1] > 1025) return false;
      size += f.originalSize;
      if (size > 96 * MB || f.originalSize > 2 * MB) throw Error();
      return true;
    },
  });
  const pack: Pack = new Map();
  for (const [name, data] of Object.entries(files)) {
    const [, key, ext] = path(name)!;
    if (ext.toLowerCase() === "xml") continue;
    const id = Number(key);
    const blob = new Blob([new Uint8Array(data)], {
      type: "image/" + ext.toLowerCase(),
    });
    const native = !/\.png$/i.test(name);
    const meta = files[name.replace(/idle(-anim)?\.png$/i, "AnimData.xml")];
    try {
      const bitmap = await createImageBitmap(blob);
      const { width, height } = bitmap;
      bitmap.close();
      if (!width || !height || width * height > 4194304) continue;
      let w = width,
        h = height,
        times: number[] = [];
      if (!native && meta && meta !== data) {
        const doc = new DOMParser().parseFromString(
          strFromU8(meta),
          "application/xml",
        );
        const idle = Array.from(doc.querySelectorAll("Anim")).find(
          (node) => node.querySelector("Name")?.textContent?.trim() === "Idle",
        );
        if (idle) {
          w = Number(idle.querySelector("FrameWidth")?.textContent);
          h = Number(idle.querySelector("FrameHeight")?.textContent);
          times = Array.from(idle.querySelectorAll("Duration"), (n) =>
            Math.max(
              40,
              Math.min(4000, (Number(n.textContent) * 1000) / 60 || 160),
            ),
          );
        }
      }
      if (!native && !times.length) {
        // Plain sheets support a horizontal strip or eight directional rows of square frames.
        if (
          height >= width * 2 &&
          height % 8 === 0 &&
          width % (height / 8) === 0
        )
          h = w = height / 8;
        else if (width % height === 0) w = height;
        else if (width !== height) continue;
      }
      if (
        !(w > 0 && h > 0) ||
        width % w ||
        height % h ||
        width / w > 64 ||
        ![1, 8].includes(height / h)
      )
        continue;
      if (!times.length) times = Array(width / w).fill(160);
      if (times.length !== width / w) continue;
      pack.set(id, { id, blob, w, h, rows: height / h, times, native });
    } catch {
      continue;
    }
  }
  if (!pack.size) throw Error();
  return pack;
}
export function useArt() {
  const [pack, set] = useState<Pack>(new Map());
  const [state, status] = useState("loading");
  useEffect(() => {
    save(new Map())
      .then((p) => {
        set(p);
        status("");
      })
      .catch(() => status("error"));
  }, []);
  async function update(file?: File) {
    status("loading");
    try {
      const imported = file ? await unpack(file) : new Map<number, Asset>();
      set(await save(imported, !file));
      status(file ? String(imported.size) : "");
    } catch {
      status("error");
    }
  }
  return { pack, state, update };
}
export function ArtSettings({
  art,
  lang,
}: {
  art: ReturnType<typeof useArt>;
  lang: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { pack, state, update } = art;
  const busy = state === "loading";
  const [confirm, ask] = useState(false);
  return (
    <section className="art">
      <div className="row">
        Sprites · 1025/1025
        <button disabled={busy} onClick={() => input.current?.click()}>
          {lang ? "Import ZIP" : "Importar ZIP"}
        </button>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) {
            ask(false);
            update(f);
          }
        }}
      />
      <small>
        {lang ? "Custom" : "Personalizados"} · {pack.size}
        <br />
        {lang ? "Local files only" : "Solo archivos locales"} · 64 MB
        <br />
        025.gif · 025.webp · 0025/Idle.png
      </small>
      <details className="credits">
        <summary>
          {lang ? "Sprite credits" : "Créditos de sprites"} · PMD SpriteCollab
        </summary>
        <pre>{credits}{"\n"}{formCredits}</pre>
      </details>
      <div role="status">
        {busy
          ? lang
            ? "Reading…"
            : "Leyendo…"
          : state === "error"
            ? lang
              ? "Could not read sprites. Check ZIP and storage."
              : "No se pudo leer. Revisa el ZIP y el almacenamiento."
            : state
              ? (lang ? "Imported " : "Importados ") + state
              : ""}
      </div>
      {pack.size > 0 && (
        <button
          disabled={busy}
          onClick={() => {
            if (!confirm) ask(true);
            else {
              ask(false);
              update();
            }
          }}
        >
          {confirm
            ? lang
              ? "Confirm removal"
              : "Confirmar borrado"
            : lang
              ? "Restore built-in sprites"
              : "Restaurar originales"}
        </button>
      )}
      {confirm && (
        <button onClick={() => ask(false)}>
          {lang ? "Cancel" : "Cancelar"}
        </button>
      )}
    </section>
  );
}
export function LocalSprite({
  asset: custom,
  id,
  battle = false,
  flip = false,
  play = false,
  thumb = false,
}: {
  asset?: Asset;
  id: number;
  battle?: boolean;
  flip?: boolean;
  play?: boolean;
  thumb?: boolean;
}) {
  const [badGif, setBadGif] = useState<number>();
  const motion = play && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animateBody = motion && !!bodies[id]?.gif && badGif !== id;
  const [loaded, setLoaded] = useState<Asset>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (custom) return;
    let active = true;
    fail(false);
    loadSprite(id, animateBody)
      .then((sprite) => {
        if (active) setLoaded(sprite);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, custom, animateBody]);
  const asset = custom || (loaded?.id === id ? loaded : undefined);
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!asset) return;
    let active = true,
      timer = 0,
      bitmap: ImageBitmap | undefined;
    if (asset.native && motion) {
      const src = URL.createObjectURL(asset.blob);
      setUrl(src);
      return () => {
        URL.revokeObjectURL(src);
        setUrl("");
      };
    }
    const { w, h, times, rows } = asset;
    createImageBitmap(asset.blob)
      .then((img) => {
        if (!active) {
          img.close();
          return;
        }
        bitmap = img;
        const ctx = ref.current?.getContext("2d");
        if (!ctx) return;
        let frame = 0;
        const row = rows > 1 && !thumb ? (flip ? 1 : rows - 1) : 0;
        let bounds = { x: 0, y: 0, width: w, height: h, pad: 0 };
        if ((battle || asset.fullBody) && !asset.native) {
          // Read just the selected row once, even with animation disabled.
          const strip = document.createElement("canvas");
          strip.width = w * times.length;
          strip.height = h;
          const sample = strip.getContext("2d");
          if (sample && strip.width) {
            sample.drawImage(img, 0, row * h, strip.width, h, 0, 0, strip.width, h);
            bounds = spriteBounds(sample.getImageData(0, 0, strip.width, h).data, w, h, times.length);
          }
        }
        const { x, y, width, height, pad } = bounds;
        ctx.canvas.width = width;
        ctx.canvas.height = height + 2 * pad;
        function draw() {
          ctx!.clearRect(0, 0, width, height + 2 * pad);
          ctx!.drawImage(img, w * frame + x, row * h + y, width, height, 0, pad, width, height);
          if (motion && times.length > 1)
            timer = window.setTimeout(draw, times[frame]);
          frame = (frame + 1) % times.length;
        }
        draw();
      })
      .catch(() => {
        if (!active) return;
        if (asset.fullBody) {
          loadBatch(asset.id).then(pack => {
            if (active) setLoaded(pack.get(asset.id));
          }).catch(() => { if (active) fail(true); });
        } else fail(true);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      bitmap?.close();
    };
  }, [asset, battle, flip, motion, thumb]);
  if (!asset || failed)
    return (
      <span aria-hidden className={thumb ? "artThumb" : "artSprite"}>
        {failed ? "?" : ""}
      </span>
    );
  const props = {
    className: thumb ? "artThumb" : "artSprite",
    style: {
      transform: flip && asset.rows === 1 ? "scaleX(-1)" : undefined,
      height: battle ? (asset.native ? Math.min(84, 84 * 1.45 * asset.h / asset.w) : 84) + "%" : undefined,
    },
  };
  return asset.native && motion ? (
    <img {...props} alt="" src={url || undefined} onError={() => {
      if (asset.fullBody) setBadGif(id);
    }} />
  ) : (
    <canvas {...props} aria-hidden ref={ref} width={asset.w} height={asset.h} />
  );
}
