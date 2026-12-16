import React, { useEffect, useRef, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { dex, localized } from "./data";
import { matcher, advance, empty } from "./match";

type Status = {
  active: boolean;
  error: string;
  seq: number;
  age: number;
  player: string;
  opponent: string;
  preview?: string;
};
const bridge = registerPlugin<{
  start(): Promise<void>;
  stop(): Promise<void>;
  preview(): Promise<void>;
  status(): Promise<Status>;
  configure(v: { coords: number[] }): Promise<void>;
}>("BattleCapture");
export const android = Capacitor.getPlatform() === "android";
const match = matcher(dex);
type Box = number[];
type Profiles = Record<string, Box[]>;
function profiles(): Profiles {
  try {
    return JSON.parse(localStorage.getItem("ph.regions") || "{}") || {};
  } catch {
    return {};
  }
}
const defaults = [
  [0.5, 0.47, 0.82, 0.61],
  [0.05, 0.05, 0.38, 0.19],
];
const builtin = ["Pokémon Añil", "GBA", "DS", "3DS", "Switch"];
function current() {
  try {
    return localStorage.getItem("ph.layout") || builtin[0];
  } catch {
    return builtin[0];
  }
}
export function useScanner() {
  const [saved, save] = useState(profiles);
  const [name, rename] = useState(current);
  const [boxes, mark] = useState(saved[name] || defaults);
  const [img, photo] = useState("");
  const [lines, raw] = useState(["", ""]);
  const [mode, set] = useState<"off" | "asking" | "preview" | "live">("off");
  const [error, alert] = useState("");
  const [stale, delay] = useState(false);
  const [readings, update] = useState([empty(), empty()]);
  const last = useRef(0);
  function reset() {
    last.current = 0;
    update([empty(), empty()]);
    raw(["", ""]);
    delay(false);
  }
  function clear() {
    set("off");
    photo("");
    reset();
  }
  function stop() {
    clear();
    if (android) void bridge.stop().catch(() => alert("stop"));
  }
  async function start() {
    alert("");
    reset();
    set("asking");
    try {
      await bridge.start();
      set("preview");
    } catch {
      clear();
      alert("permission");
    }
  }
  async function refresh() {
    reset();
    photo("");
    set("preview");
    try {
      await bridge.preview();
    } catch {
      stop();
      alert("capture");
    }
  }
  async function apply() {
    const key = name.trim();
    if (!key || !img) return;
    const next = { ...saved, [key]: boxes };
    try {
      await bridge.configure({ coords: boxes.flat() });
      reset();
      save(next);
      rename(key);
      photo("");
      set("live");
      try {
        localStorage.setItem("ph.regions", JSON.stringify(next));
        localStorage.setItem("ph.layout", key);
      } catch {}
    } catch {
      stop();
      alert("capture");
    }
  }
  useEffect(() => {
    if (mode !== "preview" && mode !== "live") return;
    let cancelled = false,
      timer = 0;
    async function tick() {
      try {
        const s = await bridge.status();
        if (cancelled) return;
        if (!s.active) {
          clear();
          alert(s.error || "stopped");
          return;
        }
        if (s.preview) photo(s.preview);
        delay(s.age > 4500);
        if (mode === "live") {
          if (s.age > 4500) {
            update([empty(), empty()]);
            raw(["", ""]);
          } else if (s.seq > last.current) {
            last.current = s.seq;
            const text = [s.player, s.opponent];
            raw(text);
            const ids = text.map(match);
            update((prev) => prev.map((r, i) => advance(r, ids[i])));
          }
        }
        timer = window.setTimeout(tick, 350);
      } catch {
        if (!cancelled) {
          stop();
          alert("capture");
        }
      }
    }
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode]);
  return {
    mode,
    start,
    stop,
    refresh,
    apply,
    img,
    boxes,
    mark,
    name,
    rename,
    saved,
    lines,
    readings,
    error,
    stale,
  };
}
export function Scanner({
  scan: s,
  lang,
  home,
}: {
  scan: ReturnType<typeof useScanner>;
  lang: number;
  home: () => void;
}) {
  const t = (a: string, b: string) => (lang ? b : a);
  const [side, choose] = useState(0);
  const origin = useRef<number[] | null>(null);
  const roles = [t("Tu Pokémon", "Your Pokémon"), t("Rival", "Opponent")];
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    return [
      clamp((e.clientX - r.left) / r.width),
      clamp((e.clientY - r.top) / r.height),
    ];
  };
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (!origin.current) return;
    const [x, y] = point(e),
      [a, b] = origin.current;
    if (Math.abs(x - a) < 0.025 || Math.abs(y - b) < 0.015) return;
    const box = [
      Math.min(x, a),
      Math.min(y, b),
      Math.max(x, a),
      Math.max(y, b),
    ];
    s.mark(s.boxes.map((v, i) => (i === side ? box : v)));
  }
  return (
    <section className="scanner">
      {s.mode === "off" && (
        <>
          {s.error && (
            <p role="alert">
              {s.error === "permission"
                ? t(
                    "Sin permiso de captura. Vuelve a intentarlo.",
                    "Capture not allowed. Try again.",
                  )
                : s.error === "stopped"
                  ? t("Captura detenida.", "Capture stopped.")
                  : t(
                      "Error de captura o lectura. Reinicia el escáner.",
                      "Capture or OCR failed. Restart scanning.",
                    )}{" "}
              ({s.error})
            </p>
          )}
          <p>
            {t(
              "Abre un combate arriba. Autoriza la captura del juego o de la pantalla principal. Comprueba la vista previa antes de activar la lectura.",
              "Open a battle above. Share the game or primary screen. Verify the preview before reading.",
            )}
          </p>
          <p>
            {t(
              "La captura se procesa en memoria. Solo se guardan las zonas. Evita mostrar información privada.",
              "Frames stay in memory. Only the regions are saved. Avoid showing private information.",
            )}
          </p>
          <button className="primary" onClick={s.start}>
            {t("Iniciar captura", "Start capture")}
          </button>
        </>
      )}
      {s.mode === "asking" &&
        t("Esperando permiso…", "Waiting for permission…")}
      {s.mode === "preview" && (
        <>
          {!s.img ? (
            <p>
              {s.stale
                ? t(
                    "Sin imagen. Mueve el juego o actualiza la vista.",
                    "No image. Move the game or refresh.",
                  )
                : t("Capturando…", "Capturing…")}
            </p>
          ) : (
            <>
              <select
                aria-label={t("Diseño", "Layout")}
                value={
                  Array.from(
                    new Set([...builtin, ...Object.keys(s.saved)]),
                  ).includes(s.name)
                    ? s.name
                    : ""
                }
                onChange={(e) => {
                  const v = e.target.value;
                  s.rename(v);
                  s.mark(s.saved[v] || defaults);
                }}
              >
                {Array.from(new Set([...builtin, ...Object.keys(s.saved)])).map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
                <option value="">{t("Nuevo perfil…", "New layout…")}</option>
              </select>
              {!builtin.includes(s.name) && (
                <input
                  maxLength={36}
                  placeholder={t("Nombre del juego", "Game name")}
                  value={s.name}
                  onChange={(e) => s.rename(e.target.value)}
                />
              )}
              <p>
                {t(
                  "Elige cada lado y arrastra un recuadro solo sobre su nombre. Excluye nivel y PS.",
                  "Select each side and drag around its name only. Exclude level and HP.",
                )}
              </p>
              <div className="flex">
                {roles.map((r, i) => (
                  <button
                    key={r}
                    aria-pressed={side === i}
                    onClick={() => choose(i)}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div
                className="shot"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  origin.current = point(e);
                }}
                onPointerMove={move}
                onPointerUp={(e) => {
                  move(e);
                  origin.current = null;
                }}
                onPointerCancel={() => (origin.current = null)}
              >
                <img
                  draggable={false}
                  src={s.img}
                  alt={t("Pantalla capturada", "Screen preview")}
                />
                {s.boxes.map(([l, y, r, b], i) => (
                  <i
                    key={i}
                    style={{
                      left: l * 100 + "%",
                      top: y * 100 + "%",
                      width: (r - l) * 100 + "%",
                      height: (b - y) * 100 + "%",
                      borderColor: i ? "#ff7070" : "#53e5ff",
                    }}
                  />
                ))}
              </div>
              <button
                className="primary"
                disabled={!s.name.trim() || s.name in Object.prototype}
                onClick={async () => {
                  await s.apply();
                  home();
                }}
              >
                {t("Leer nombres", "Read names")}
              </button>
            </>
          )}
        </>
      )}
      {s.mode === "live" && (
        <>
          <p>
            {s.name} ·{" "}
            {s.stale
              ? t("Sin fotogramas recientes", "No recent frames")
              : t("Lectura local", "Local OCR")}
          </p>
          {roles.map((r, i) => (
            <p key={r}>
              {r} · {s.lines[i] || "—"}
              <br />
              <em>
                {s.readings[i].id
                  ? localized(dex[s.readings[i].id - 1], lang)
                  : t("Buscando…", "Searching…")}
              </em>
            </p>
          ))}
        </>
      )}
      {(s.mode === "preview" || s.mode === "live") && (
        <div className="flex justify-between">
          <button onClick={s.refresh}>
            {s.mode === "live"
              ? t("Calibrar", "Calibrate")
              : t("Actualizar", "Refresh")}
          </button>
          <button className="halt" onClick={s.stop}>
            {t("Detener", "Stop")}
          </button>
        </div>
      )}
    </section>
  );
}
