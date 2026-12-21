import { translate } from "./data";
import React, { useEffect, useRef, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import {
  aiZones,
  aiSpecies,
  compile,
  relativeMasks,
  signature,
  unpackRGB,
  resolveSide,
  visual,
  textual,
  type Method,
  type Sample,
} from "./vision";
import { dex, localized, findSpecies, forGame } from "./data";
import { matcher, advanceBattle, empty, isTie, tieOptions, type BattleChoice, resolveMega } from "./match";

import { TeamPanel, readTeams, emptyTeam } from "./TeamPanel";
import { nicknameID, importParty, type Team } from "./team";
type Status = {
  active: boolean;
  error: string;
  seq: number;
  age: number;
  scene?: number;
  pSeq?: number;
  oSeq?: number;
  pAge?: number;
  oAge?: number;
  player: string;
  opponent: string;
  preview?: string;
  left?: string;
  right?: string;
};
const bridge = registerPlugin<{
  readTeam(opts: { crops: string[] }): Promise<{ names: string[] }>;
  start(options: { language: number }): Promise<void>;
  stop(): Promise<void>;
  preview(): Promise<void>;
  status(after: { pSeq: number; oSeq: number }): Promise<Status>;
  configure(v: { coords: number[]; method: Method; battleOnly: boolean }): Promise<void>;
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
  [0.08, 0.35, 0.47, 0.78],
  [0.54, 0.03, 0.92, 0.47],
];
const builtin = ["Pokémon Añil", "GB / GBC", "GBA", "DS"];
const methods: Method[] = [
  "names",
  "party",
  "nuzlocke",
  "hybrid",
  "sprites",
  "ai",
];
function layout(saved: Profiles, name: string) {
  const old = saved[name];
  return defaults.map((v, i) => old?.[i] || v);
}
type Library = Record<
  string,
  { method: Method; samples: Sample[]; exclusions?: Box[][] }
>;
function getLibrary(): Library {
  try {
    return JSON.parse(localStorage.getItem("ph.vision1") || "{}") || {};
  } catch {
    return {};
  }
}
const none: Sample[] = [];

function current() {
  try {
    return localStorage.getItem("ph.layout") || builtin[0];
  } catch {
    return builtin[0];
  }
}
export function useScanner() {
  const [teams, store] = useState(readTeams);
  const [saved, save] = useState(profiles);
  const [name, rename] = useState(current);
  const [normalBoxes, normalMark] = useState(() => layout(saved, name));
  const [ratio, setRatio] = useState(16 / 9);
  const [aiLayouts, saveAi] = useState<Profiles>(() => {
    try {
      return JSON.parse(localStorage.getItem("ph.aiLayouts") || "{}") || {};
    } catch {
      return {};
    }
  });

  const [library, write] = useState(getLibrary);
  const key = name.trim();
  const team = React.useMemo(() => teams[key] || emptyTeam(), [key, teams]);
  function saveTeam(value: Team) {
    if (!key || key in Object.prototype) return false;
    const next = { ...teams, [key]: value };
    try {
      localStorage.setItem("ph.teams", JSON.stringify(next));
      store(next);
      return true;
    } catch {
      return false;
    }
  }
  const samples = library[key]?.samples || none;
  const [exclusions, exclude] = useState<Box[][]>(
    () => library[key]?.exclusions ?? [[], []],
  );
  const [method, chooseMethod] = useState<Method>(
    library[key]?.method || "names",
  );
  const aiKey = JSON.stringify([key, Math.round(ratio * 100)]);
  const boxes = React.useMemo(
    () =>
      method === "ai"
        ? [
            ...normalBoxes.slice(0, 2),
            ...(aiLayouts[aiKey] || aiZones(ratio, 1)),
          ]
        : normalBoxes,
    [method, aiLayouts, aiKey, ratio, normalBoxes],
  );
  function mark(value: Box[]) {
    if (method === "ai")
      saveAi((prev) => ({ ...prev, [aiKey]: value.slice(2) }));
    else normalMark(value);
  }
  function autoZones() {
    saveAi((prev) => {
      const next = { ...prev };
      delete next[aiKey];
      return next;
    });
  }
  const masks = React.useMemo(
    () => [0, 1].map((i) => relativeMasks(boxes[i + 2], exclusions[i])),
    [boxes, exclusions],
  );
  const detect = React.useMemo(() => compile(samples), [samples]);
  const [sources, source] = useState(["", ""]);
  const [warning, warn] = useState(false);
  function persist(items: Sample[]) {
    if (!key || key in Object.prototype) return false;
    const next = { ...library, [key]: { method, samples: items, exclusions } };
    try {
      localStorage.setItem("ph.vision1", JSON.stringify(next));
      write(next);
      warn(false);
      return true;
    } catch {
      warn(true);
      return false;
    }
  }
  function chooseProfile(v: string) {
    rename(v);
    exclude(library[v]?.exclusions ?? [[], []]);
    normalMark(layout(saved, v));
    chooseMethod(library[v]?.method || "names");
  }

  const [img, photo] = useState("");
  const [lines, raw] = useState(["", ""]);
  const [mode, set] = useState<"off" | "asking" | "preview" | "live">("off");
  const [error, alert] = useState("");
  const [scene, setScene] = useState(-1);
  const [battleOnly, setBattleOnly] = useState(() => {
    try { return localStorage.getItem("ph.battleOnly") !== "off"; }
    catch { return true; }
  });
  const [stale, delay] = useState(false);
  const [signals, update] = useState([empty(), empty()]);
  const readings = signals.map(resolveMega);
  const tied = signals.map(r => isTie(r.id) ? tieOptions[r.id] : null);
  function chooseMega(side: number, choice?: BattleChoice) {
    update(old => old.map((r,i) => i === side && isTie(r.id) && r.id === signals[i].id ? { ...r, choice } : r));
  }
  const last = useRef([0, 0]);
  const expired = useRef([false, false]);
  function reset() {
    setScene(-1);
    last.current = [0, 0];
    expired.current = [false, false];
    source(["", ""]);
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
  async function start(language: number) {
    alert("");
    reset();
    set("asking");
    try {
      await bridge.start({language});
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
    const next = { ...saved, [key]: normalBoxes };
    try {
      await bridge.configure({ coords: boxes.flat(), method, battleOnly });
      persist(samples);
      reset();
      save(next);
      rename(key);
      photo("");
      set("live");
      try {
        if (method === "ai")
          localStorage.setItem("ph.aiLayouts", JSON.stringify(aiLayouts));
        localStorage.setItem("ph.battleOnly", battleOnly ? "on" : "off");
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
        const s = await bridge.status({
          pSeq: last.current[0],
          oSeq: last.current[1],
        });
        if (cancelled) return;
        if (!s.active) {
          clear();
          alert(s.error || "stopped");
          return;
        }
        if (s.preview) photo(s.preview);
        delay(s.age > 4500);
        if (mode === "live") {
          const phase = method === "ai" ? s.scene ?? -1 : -1;
          setScene(phase);
          const ages = [s.pAge ?? s.age, s.oAge ?? s.age];
          const seq = [s.pSeq ?? s.seq, s.oSeq ?? s.seq];
          const text = [s.player || "", s.opponent || ""];
          const from = ["", ""];
          const ids = seq.map((revision, i) => {
            if (ages[i] > 4500) {
              if (expired.current[i]) return null;
              expired.current[i] = true;
              text[i] = "";
              return 0;
            }
            if (revision <= last.current[i]) return null;
            last.current[i] = revision;
            expired.current[i] = false;
            if (method === "ai") {
              const id = isTie(Number(text[i])) ? Number(text[i]) : aiSpecies(text[i]);
              text[i] = "";
              from[i] = id ? "IA" : "—";
              return id;
            }
            const useAlias = method === "party" && i === 0;
            const ocr = useAlias
              ? nicknameID(team.members, text[i])
              : textual(method, i)
                ? match(text[i])
                : 0;
            const image = visual(method, i)
              ? detect(unpackRGB((i ? s.right : s.left) || "", masks[i]), i)
              : 0;
            const id = resolveSide(method, i, ocr, image);
            from[i] = !id
              ? "—"
              : image === id && ocr === id
                ? "2D + OCR"
                : image === id
                  ? "2D"
                  : "OCR";
            return id;
          });
          if (ids.some((id) => id !== null)) {
            const merge = (old: string[], next: string[]) =>
              old.every((v, i) => ids[i] === null || v === next[i])
                ? old
                : old.map((v, i) => (ids[i] === null ? v : next[i]));
            raw((prev) => merge(prev, text));
            source((prev) => merge(prev, from));
            const now = performance.now();
            update((prev) => {
              const result = prev.map((r, i) => {
                const id = ids[i];
                if (id === null) return r;
                if (ages[i] > 4500) return empty();
                const style = method === "ai" ? Number((i ? s.right : s.left) || 0) : 0;
                // The capture worker already confirmed each side independently.
                if (phase >= 0) {
                  if (phase === 0 || !id) return r.id ? empty() : r;
                  if (r.id === id && (r.form?.id || 0) === style) return r;
                  return { ...empty(), id, seen: now,
                    form: style ? { ...empty(), id: style, seen: now } : undefined };
                }
                return advanceBattle(r, id, now, style);
              });
              return result.every((r, i) => r === prev[i]) ? prev : result;
            });
          }
        }
        timer = window.setTimeout(tick, mode === "live" ? (method === "ai" ? 200 : 75) : 300);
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
  }, [mode, method, detect, masks, team]);
  return {
    mode,
    autoZones, scene, battleOnly, setBattleOnly,
    setRatio,
    team,
    saveTeam,
    method,
    chooseMethod,
    exclusions,
    exclude,
    masks,
    samples,
    persist,
    warning,
    chooseProfile,
    sources,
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
    readings, tied, chooseMega,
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
  const t = translate(lang);

  const inputFile = useRef<HTMLInputElement>(null);
  const [importNote, note] = useState("");
  async function importFile(file: File) {
    try {
      if (file.size > 32000) throw Error();
      const members = importParty(await file.text());
      const known = [
        ...s.team.known.filter((v) => !members.some((m) => m.icon === v.icon)),
        ...members.filter((m) => m.icon).map(({ id, icon }) => ({ id, icon })),
      ].slice(-300);
      if (!s.saveTeam({ ...s.team, members, known })) throw Error();
      s.chooseMethod("party");
      note(t("Equipo importado", "Party imported") + " · " + members.length);
    } catch {
      note(t("No se pudo importar el equipo.", "Could not import party."));
    }
  }
  const [party, setParty] = useState(false);
  const [returning, returnToBattle] = useState(false);
  const [area, selectArea] = useState(2);
  const [drawing, draw] = useState(false);
  const [draft, outline] = useState<Box | null>(null);
  const [query, search] = useState("");
  const [notice, report] = useState("");
  const img = useRef<HTMLImageElement>(null);
  const options = [
    t("Nombres", "Names"),
    t("Nuzlocke · Equipo", "Nuzlocke · Party"),
    t("Espalda + OCR", "Back sprite + OCR"),
    t("Mixto", "Hybrid"),
    "Sprites",
    t("IA automática", "Automatic AI"),
  ];
  const ai = s.method === "ai";
  const slots = [0, 1, 2, 3].filter((i) =>
    i < 2 ? textual(s.method, i) : visual(s.method, i - 2),
  );
  const target = slots.includes(area) ? area : slots[0];
  const ignored = s.exclusions[target - 2] || [];
  function setIgnored(next: Box[]) {
    s.exclude(s.exclusions.map((v, i) => (i === target - 2 ? next : v)));
    report("");
  }
  function teach(id: number) {
    const el = img.current;
    if (!el?.naturalWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const [x, y, r, b] = s.boxes[target];
    ctx.drawImage(
      el,
      x * el.naturalWidth,
      y * el.naturalHeight,
      (r - x) * el.naturalWidth,
      (b - y) * el.naturalHeight,
      0,
      0,
      64,
      64,
    );
    const data = ctx.getImageData(0, 0, 64, 64).data;
    const rgb = new Uint8Array(12288);
    for (let i = 0; i < 4096; i++)
      rgb.set(data.subarray(4 * i, 4 * i + 3), 3 * i);
    const key = signature(rgb, s.masks[target - 2]);
    if (!key) {
      report(
        t(
          "Sin silueta clara. Ajusta el recuadro.",
          "No clear silhouette. Adjust the box.",
        ),
      );
      return;
    }
    const side = target - 2;
    const others = s.samples.filter(
      (v) => v.side !== side || (v.id !== id && v.key !== key),
    );
    const poses = s.samples
      .filter((v) => v.side === side && v.id === id && v.key !== key)
      .slice(-3);
    if (s.persist([...others, ...poses, { id, side, key }])) {
      report("✓ " + localized(dex[id - 1], lang));
      search("");
    }
  }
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
  function move(e: React.PointerEvent<HTMLDivElement>, finish = false) {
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
    if (drawing && target >= 2) {
      if (!finish) {
        outline(box);
        return;
      }
      if (relativeMasks(s.boxes[target], [box]).length) {
        setIgnored([...ignored, box]);
        draw(false);
      } else
        report(
          t(
            "Marca sobre el recuadro del sprite.",
            "Mark inside the sprite area.",
          ),
        );
      return;
    }
    s.mark(s.boxes.map((v, i) => (i === target ? box : v)));
  }
  return (
    <section className="scanner">
      {s.mode === "off" && (
        <>
          {s.error && (
            <p role="alert">
              {s.error === "ai"
                ? t(
                    "Error al cargar PokeVision. Reinicia la captura o elige Nombres.",
                    "PokeVision could not start. Restart capture or choose Names.",
                  )
                : s.error === "permission"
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
              "Para Nuzlocke abre el menú del equipo arriba. Para otros modos abre un combate. Autoriza la captura del juego o de la pantalla principal. Comprueba la vista previa antes de activar la lectura.",
              "For Nuzlocke open the party menu above. Otherwise open a battle. Share the game or primary screen. Verify the preview before reading.",
            )}
          </p>
          <p>
            {t(
              "La captura se procesa en memoria. Se guardan localmente las zonas, los patrones y los apodos confirmados. Evita mostrar información privada.",
              "Frames stay in memory. Regions, visual patterns and confirmed nicknames are stored locally. Avoid showing private information.",
            )}
          </p>
          <button
            className="primary"
            onClick={() => {
              s.chooseMethod("ai");
              setParty(false);
              returnToBattle(false);
              draw(false);
              selectArea(2);
              s.start(lang);
            }}
          >
            {t("IA automática", "Automatic AI")}
          </button>
          <button onClick={() => s.start(lang)}>
            {t("Otros modos", "Other modes")}
          </button>
          <button
            onClick={() => {
              s.chooseMethod("party");
              setParty(true);
              s.start(lang);
            }}
          >
            {t("Nuzlocke · Leer equipo", "Nuzlocke · Read party")}
          </button>
          <details className="party">
            <summary>
              {t("Importar equipo privado", "Import private party")}
            </summary>
            <p>
              {s.name} ·{" "}
              {t(
                "El JSON sustituirá el equipo de este perfil en el dispositivo.",
                "JSON replaces this profile’s local party.",
              )}
            </p>
            <input
              hidden
              type="file"
              ref={inputFile}
              accept=".json,application/json,text/plain"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void importFile(f);
              }}
            />
            <button onClick={() => inputFile.current?.click()}>
              {t("Elegir JSON", "Select JSON")}
            </button>
            <div role="status">{importNote}</div>
          </details>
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
                  s.chooseProfile(v);
                  if (party) s.chooseMethod("party");
                  else if (ai) s.chooseMethod("ai");
                  returnToBattle(false);
                  draw(false);
                  selectArea(0);
                  search("");
                  report("");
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
              <select
                className="method"
                aria-label={t("Detección", "Detection")}
                value={s.method}
                onChange={(e) => {
                  setParty(e.target.value === "party");
                  returnToBattle(false);
                  s.chooseMethod(e.target.value as Method);
                  draw(false);
                  selectArea(e.target.value === "nuzlocke" ? 2 : 0);
                  search("");
                  report("");
                }}
              >
                {methods.map((v, i) => (
                  <option key={v} value={v}>
                    {options[i]}
                  </option>
                ))}
              </select>
              {s.method === "party" && party ? (
                <TeamPanel
                  key={s.name}
                  image={s.img}
                  team={s.team}
                  remember={s.saveTeam}
                  lang={lang}
                  refresh={s.refresh}
                  close={() => setParty(false)}
                  read={async (crops) =>
                    (await bridge.readTeam({ crops })).names
                  }
                  commit={(v) => {
                    if (!s.saveTeam(v)) return false;
                    setParty(false);
                    returnToBattle(true);
                    selectArea(0);
                    return true;
                  }}
                />
              ) : (
                <>
                  {s.method === "party" && (
                    <div className="party">
                      <p>
                        {t("Equipo guardado", "Saved party")} ·{" "}
                        {s.team.members.length}/6
                      </p>
                      {s.team.members.map((m) => (
                        <small key={m.nickname}>
                          {m.nickname} → {localized(dex[m.id - 1], lang)}
                          <br />
                        </small>
                      ))}
                      <button onClick={() => setParty(true)}>
                        {t("Escanear o editar equipo", "Scan or edit party")}
                      </button>
                      {returning && (
                        <>
                          <p>
                            {t(
                              "Ahora abre un combate arriba y actualiza la vista.",
                              "Open a battle above and refresh the preview.",
                            )}
                          </p>
                          <button
                            className="primary"
                            onClick={() => {
                              returnToBattle(false);
                              s.refresh();
                            }}
                          >
                            {t("Ya estoy en combate", "Battle ready")}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {!(
                    s.method === "party" &&
                    (returning || !s.team.members.length)
                  ) && (
                    <>
                      <p>
                        {s.method === "party"
                          ? t(
                              "Marca tu apodo y el nombre rival. ",
                              "Mark your nickname and the opponent name. ",
                            )
                          : s.method === "nuzlocke"
                            ? t(
                                "Tu sprite y el nombre rival.",
                                "Your sprite and opponent’s name.",
                              )
                            : s.method === "hybrid"
                              ? t(
                                  "Prioridad a tu sprite y al nombre rival. Usa el otro método si falla.",
                                  "Your sprite and rival’s name first. Other method as fallback.",
                                )
                              : null}
                        {ai
                          ? t(
                              "La IA ajusta el tamaño del sprite. Deja un Pokémon por zona. Para corregirla, elige un lado y arrastra.",
                              "AI adjusts to sprite size. Keep one Pokémon per region. Select a side and drag to adjust.",
                            )
                          : target < 2
                            ? t(
                                " Marca solo el nombre, sin nivel ni PS.",
                                " Frame only the name, excluding level and HP.",
                              )
                            : t(
                                " Rodea el sprite con un pequeño margen, sin texto. Enseña cada especie una vez.",
                                " Frame the sprite with a small margin, excluding text. Teach each species once.",
                              )}
                      </p>
                      {ai && (
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={s.battleOnly}
                            onChange={e => s.setBattleOnly(e.target.checked)} />
                          {t("Solo combate · filtrar transiciones", "Battle only · filter transitions")}
                        </label>
                      )}
                      {ai && (
                        <button onClick={s.autoZones}>
                          {t("Restaurar zonas de Añil", "Reset Añil regions")}
                        </button>
                      )}
                      <div className="zones">
                        {slots.map((i) => (
                          <button
                            key={i}
                            data-zone={i}
                            aria-pressed={target === i}
                            onClick={() => {
                              selectArea(i);
                              draw(false);
                              search("");
                              report("");
                            }}
                          >
                            {i % 2 ? t("Rival", "Rival") : t("Tú", "You")} ·{" "}
                            {i < 2 ? t("Nombre", "Name") : "Sprite"}
                          </button>
                        ))}
                      </div>
                      {!ai && target >= 2 && (
                        <div className="mask-tools">
                          <button
                            disabled={ignored.length >= 4}
                            aria-pressed={drawing}
                            onClick={() => {
                              draw(!drawing);
                              report("");
                            }}
                          >
                            {drawing
                              ? t("Cancelar", "Cancel")
                              : t("Ignorar zona", "Ignore area")}
                          </button>
                          {ignored.length > 0 && (
                            <button
                              onClick={() => {
                                setIgnored(ignored.slice(0, -1));
                                draw(false);
                              }}
                            >
                              {t("Deshacer", "Undo")} ({ignored.length})
                            </button>
                          )}
                          {drawing && (
                            <small>
                              {t(
                                "Dibuja sobre lo que tapa al Pokémon.",
                                "Drag across the obstruction.",
                              )}
                            </small>
                          )}
                        </div>
                      )}
                      <div
                        className="shot"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          origin.current = point(e);
                        }}
                        onPointerMove={(e) => move(e)}
                        onPointerUp={(e) => {
                          move(e, true);
                          outline(null);
                          origin.current = null;
                        }}
                        onPointerCancel={() => {
                          origin.current = null;
                          outline(null);
                        }}
                      >
                        <img
                          onLoad={(e) =>
                            s.setRatio(
                              e.currentTarget.naturalWidth /
                                e.currentTarget.naturalHeight,
                            )
                          }
                          ref={img}
                          draggable={false}
                          src={s.img}
                          alt={t("Pantalla capturada", "Screen preview")}
                        />
                        {s.boxes.map(
                          ([l, y, r, b], i) =>
                            slots.includes(i) && (
                              <i
                                key={i}
                                style={{
                                  left: l * 100 + "%",
                                  top: y * 100 + "%",
                                  width: (r - l) * 100 + "%",
                                  height: (b - y) * 100 + "%",
                                  opacity: target === i ? 1 : 0.44,
                                  borderStyle:
                                    target === i ? "solid" : "dashed",
                                  borderColor: i % 2 ? "#ff7070" : "#53e5ff",
                                }}
                              />
                            ),
                        )}
                        {!ai &&
                          target >= 2 &&
                          [...ignored, ...(draft ? [draft] : [])].map(
                            ([x, y, r, b], i) => (
                              <i
                                className="excluded"
                                key={"mask" + i}
                                style={{
                                  left: x * 100 + "%",
                                  top: y * 100 + "%",
                                  width: (r - x) * 100 + "%",
                                  height: (b - y) * 100 + "%",
                                }}
                              />
                            ),
                          )}
                      </div>
                      {!ai && target >= 2 && (
                        <div className="teach">
                          <input
                            type="search"
                            value={query}
                            maxLength={40}
                            onChange={(e) => {
                              search(e.target.value);
                              report("");
                            }}
                            placeholder={t(
                              "Enseñar · nombre real o número",
                              "Teach · species or number",
                            )}
                          />
                          {query.trim() &&
                            findSpecies(query)
                              .slice(0, 6)
                              .map((species) => (
                                <button
                                  className="row"
                                  key={species.id}
                                  disabled={
                                    !s.name.trim() ||
                                    s.name.trim() in Object.prototype
                                  }
                                  onClick={() => teach(species.id)}
                                >
                                  + {localized(species, lang)} #{species.id}
                                </button>
                              ))}
                          {query.trim() &&
                            !findSpecies(query).length &&
                            t("Sin resultados", "No results")}
                          <div role="status">{notice}</div>
                          {ignored.length > 0 &&
                            s.samples.some(
                              (v) =>
                                v.side === target - 2 && v.key.length < 1200,
                            ) && (
                              <p>
                                {t(
                                  "Vuelve a enseñar las referencias de la versión 0.6 para usar las zonas ignoradas.",
                                  "Teach 0.6 references again to use ignored areas.",
                                )}
                              </p>
                            )}
                          <details>
                            <summary>
                              {t("Referencias", "References")} ·{" "}
                              {
                                s.samples.filter((v) => v.side === target - 2)
                                  .length
                              }
                            </summary>
                            {s.samples.map(
                              (v, i) =>
                                v.side === target - 2 && (
                                  <button
                                    className="row"
                                    key={i}
                                    onClick={() => {
                                      s.persist(
                                        s.samples.filter((_, j) => i !== j),
                                      );
                                      report("");
                                    }}
                                  >
                                    {localized(dex[v.id - 1], lang)} ·{" "}
                                    {t("Eliminar", "Remove")}
                                  </button>
                                ),
                            )}
                          </details>
                        </div>
                      )}
                      {s.warning && (
                        <p role="alert">
                          {t(
                            "No se pudo guardar. Comprueba el espacio.",
                            "Could not save. Check storage.",
                          )}
                        </p>
                      )}
                      {!ai &&
                        slots.some(
                          (i) =>
                            i >= 2 && !s.samples.some((v) => v.side === i - 2),
                        ) && (
                          <p>
                            {t(
                              "Faltan referencias de sprite. Enseña una especie por lado visual.",
                              "Missing sprite references. Teach a species for each visual side.",
                            )}
                          </p>
                        )}
                      <button
                        className="primary"
                        disabled={
                          !s.name.trim() ||
                          s.name.trim() in Object.prototype ||
                          (!ai &&
                            s.method !== "hybrid" &&
                            slots.some(
                              (i) =>
                                i >= 2 &&
                                !s.samples.some((v) => v.side === i - 2),
                            ))
                        }
                        onClick={async () => {
                          await s.apply();
                          home();
                        }}
                      >
                        {s.method === "names"
                          ? t("Leer nombres", "Read names")
                          : t("Iniciar detección", "Start detection")}
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {s.mode === "live" && (
        <>
          <p>
            {s.name} · {options[methods.indexOf(s.method)]} ·{" "}
            {s.stale
              ? t("Sin fotogramas recientes", "No recent frames")
              : t("Lectura local", "Local scan")}
          </p>
          {roles.map((r, i) => (
            <p key={r}>
              {r} · {s.sources[i]} {s.lines[i] || ""}
              <br />
              <em>
                {s.tied[i] && !s.readings[i].id ? (s.tied[i]?.[0] === 380 ? "Mega Latias / Mega Latios" : s.tied[i]?.[0] === 841 ? "Flapple / Appletun" : "Toxtricity G-Max") : s.readings[i].id
                  ? [localized(dex[s.readings[i].id - 1], lang),
                     forGame(dex[s.readings[i].id - 1], 8, lang, s.readings[i].form?.id).formLabel]
                      .filter(Boolean).join(" · ")
                  : t("Buscando…", "Searching…")}
              </em>
            </p>
          ))}
        </>
      )}
      {(s.mode === "preview" || s.mode === "live") && (
        <div className="flex justify-between">
          {!(
            s.mode === "preview" &&
            s.method === "party" &&
            (party || returning)
          ) && (
            <button onClick={s.refresh}>
              {s.mode === "live"
                ? ai
                  ? t("Ajustar zonas", "Adjust regions")
                  : t("Calibrar / enseñar", "Calibrate / teach")
                : t("Actualizar", "Refresh")}
            </button>
          )}
          <button
            className="halt"
            onClick={() => {
              setParty(false);
              returnToBattle(false);
              s.stop();
            }}
          >
            {t("Detener", "Stop")}
          </button>
        </div>
      )}
    </section>
  );
}
