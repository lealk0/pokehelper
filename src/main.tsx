import { Tutorial } from "./Tutorial";
import { translate } from "./data";
import { android, Scanner, useScanner } from "./Scanner";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/jersey-25/latin-400.css";
import "./style.css";
import {
  localized,
  dex,
  types,
  code,
  forGame, formOptions,
  color,
  findSpecies,
  games,
} from "./data";
import { ArtSettings, LocalSprite, useArt } from "./LocalSprites";

const initial = { lang: 0, game: 8, anim: true, ids: [3, 6] };
function boot() {
  try {
    const saved = JSON.parse(localStorage.getItem("ph.v1") || "null");
    return saved ? { ...initial, ...saved, lang: [0,1,2].includes(saved.lang) ? saved.lang : 0 } : initial;
  } catch {
    return initial;
  }
}
type Screen =
  "scan" | "battle" | "dex" | "game" | "settings" | "switch" | "detail" | "tutorial";
function App() {
  const art = useArt();
  const scan = useScanner();
  const [opts, set] = useState<typeof initial>(boot);
  const { lang, game, anim } = opts;
  const [screen, show] = useState<Screen>("battle");
  const live = scan.mode === "live";
  const [manual, pin] = useState([0, 0]);
  const [follow, track] = useState(-1);
  useEffect(() => {
    if (!live) pin([0, 0]);
  }, [live]);
  const automatic = (i: number) => live && !manual[i];
  const ids = live
    ? scan.readings.map((s, i) => manual[i] || s.id || opts.ids[i])
    : opts.ids;
  useEffect(() => {
    if (scan.mode === "preview" && screen !== "scan") scan.stop();
  }, [screen, scan.mode]);
  const t = translate(lang);
  const [side, choose] = useState(0);
  const [gen, filterGen] = useState(0);
  const [type, filterType] = useState("");
  const [page, paginate] = useState(0);
  const [query, search] = useState("");
  const [fixed, select] = useState(3);
  const [origin, from] = useState<Screen>("battle");
  const dialog = useRef<HTMLDialogElement>(null);
  const home = () => show("battle");
  useEffect(() => {
    document.documentElement.lang = t("es", "en");
    try {
      localStorage.setItem("ph.v1", JSON.stringify(opts));
    } catch {}
  }, [opts]);
  useEffect(() => {
    const d = dialog.current!;
    if (screen === "battle") d.close();
    else {
      if (!d.open) d.showModal();
      d.scrollTop = 0;
      d.querySelector("input")?.focus();
    }
  }, [screen]);
  const role = [t("Tu Pokémon", "Your Pokémon"), t("Rival", "Opponent")];
  const labels = [
    t("PS", "HP"),
    t("Ataque", "Attack"),
    t("Defensa", "Defense"),
    t("At. Esp.", "Sp. Atk"),
    t("Def. Esp.", "Sp. Def"),
    t("Velocidad", "Speed"),
  ];
  const titles = {
    tutorial: "Tutorial",
    scan: t("Detector", "Scanner"),
    battle: t("Combate", "Battle"),
    dex: "Pokédex",
    game: t("Juegos", "Games"),
    switch: t("Cambiar", "Switch"),
    settings: t("Ajustes", "Settings"),
    detail: t("Detalles", "Details"),
  };
  // Two independent battle overrides and a temporary Pokédex selection.
  const [overrides, setOverrides] = useState([-1, -1, -1]);
  const correct = (slot: number, value: number) =>
    setOverrides(old => old.map((v, i) => slot === i ? value : v));
  useEffect(() => correct(0, -1), [ids[0], live, manual[0]]);
  useEffect(() => correct(1, -1), [ids[1], live, manual[1]]);
  const autoForm = (i: number) => i < 2 && automatic(i) && scan.method === "ai";
  const lookup = (id: number, slot: number) => {
    const choice = overrides[slot];
    const style = choice >= 0 ? choice : autoForm(slot) ? scan.readings[slot].form?.id : 0;
    return forGame(dex[id - 1], game, lang, style);
  };
  const following = screen === "detail" && follow >= 0;
  const waiting = following && automatic(follow) && !scan.readings[follow].id;
  const selected = following ? ids[follow] : fixed;
  const slot = following ? follow : 2;
  const detail = lookup(selected, slot);
  const choices = formOptions(selected, lang);
  function open(id: number, side = -1) {
    track(side);
    if (side < 0) correct(2, -1);
    select(id);
    from(screen);
    show("detail");
  }
  function change(i: number, id: number) {
    if (live) {
      pin((old) => old.map((v, j) => (i === j ? id : v)));
      set({ ...opts, ids: opts.ids.map((v, j) => (i === j ? id : v)) });
      home();
      return;
    }
    set({ ...opts, ids: ids.map((v, j) => (j === i ? id : v)) });
    home();
  }
  const profile = (i: number) =>
    i === 8 ? t("Nacional", "National") : games[i];
  const list = React.useMemo(
    () =>
      findSpecies(query).filter(
        (s) =>
          (!gen || s.gen === gen) &&
          (!type || forGame(s, game).types.some((k) => k === type)),
      ),
    [query, gen, type, game],
  );
  const pages = Math.ceil(list.length / 40);
  const pager = pages > 1 && (
    <div className="pager flex items-center justify-between">
      <button
        disabled={!page}
        onClick={() => {
          paginate(page - 1);
          dialog.current!.scrollTop = 0;
        }}
      >
        ‹ {t("Anterior", "Prev")}
      </button>
      <span>
        {page + 1} / {pages}
      </span>
      <button
        disabled={page + 1 >= pages}
        onClick={() => {
          paginate(page + 1);
          dialog.current!.scrollTop = 0;
        }}
      >
        {t("Siguiente", "Next")} ›
      </button>
    </div>
  );
  const back = () => show(screen === "detail" ? origin : "battle");
  const needsChoice = (i: number) => autoForm(i) && scan.tied[i] && !scan.readings[i].id;
  const megaQuestion = (i: number) => (
    <div className="megaChoice" role="group" aria-label={role[i]}>
      <p>{t("¿Cuál es?", "Which one?")}</p>
      {scan.tied[i]?.map(id => (
        <button key={id} onClick={() => {
          correct(i,-1);
          scan.chooseMega(i,id);
        }}>{id >= 10000 ? formOptions(849,lang).find(x => x.key === id)?.label
              : (id < 400 ? "Mega " : "") + localized(dex[id - 1],lang)}</button>
      ))}
    </div>
  );
  const badges = (s: typeof detail) => (
    <div className="tags flex justify-center">
      {s.types.map((k) => (
        <span key={k} style={{ background: types[k][1] }}>
          {t(types[k][0], k)}
        </span>
      ))}
    </div>
  );
  return (
    <main className={anim ? "animated" : ""}>
      <header className="flex items-center">
        <h1>
          Poke<b>Helper</b>
        </h1>
        <button className="profile ml-auto" onClick={() => show("game")}>
          {profile(game)} ▾
        </button>
        {android ? (
          <button className="demo" onClick={() => show("scan")}>
            {live
              ? scan.method === "ai"
                ? scan.scene === 2 ? t("Pausa", "Hold") : t("● IA", "● AI")
                : scan.method === "party"
                  ? "● " + t("Equipo", "Party")
                  : scan.method === "names"
                    ? "● OCR"
                    : "● 2D"
              : t("Leer", "Scan")}
          </button>
        ) : (
          <span className="demo">DEMO</span>
        )}
        <button
          className="help" aria-label={titles.tutorial} title={titles.tutorial}
          onClick={() => show("tutorial")}
        >!</button>
        <button
          className="gear"
          aria-label={titles.settings}
          onClick={() => show("settings")}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path
              fillRule="evenodd"
              d="M9 1h6v3h3V3h3v5h-2v2h4v5h-4v2h2v4h-4v-2h-2v4H9v-4H7v2H3v-4h2v-2H1v-5h4V8H3V3h3v1h3zm1 7v2H8v4h2v2h4v-2h2v-4h-2V8z"
            />
          </svg>
        </button>
      </header>
      <section className="cards grid grid-cols-2">
        {ids.map((id, i) => {
          if (needsChoice(i)) return (
            <section className="card pending" key={i}>
              <h2>{role[i]}</h2>
              {megaQuestion(i)}
            </section>
          );
          if (automatic(i) && !scan.readings[i].id)
            return (
              <button
                className="card pending"
                key={i}
                onClick={() => show("scan")}
              >
                <h2>
                  {role[i]}
                  {live && (manual[i] || overrides[i] >= 0) ? " · M" : ""}
                </h2>
                <span>
                  {scan.stale
                    ? t("Sin señal", "No signal")
                    : scan.scene === 0
                      ? t("Esperando combate", "Waiting for battle")
                    : scan.method === "ai" && scan.sources[i] === "—"
                      ? t("Sin identificar", "Unidentified")
                      : t("Buscando…", "Scanning…")}
                </span>
                <span>{t("Calibrar", "Calibrate")} ›</span>
              </button>
            );
          const s = lookup(id, i);
          return (
            <button
              className="card"
              key={i}
              onClick={() => open(id, i)}
              aria-label={role[i] + " · " + s.name + " " + s.formLabel}
            >
              <h2>
                {role[i]}
                {live && (manual[i] || overrides[i] >= 0) ? " · M" : ""}
              </h2>
              <LocalSprite
                key={s.artId}
                asset={art.pack.get(s.artId)}
                play={anim && screen === "battle"}
                id={s.artId}
                battle
                flip={i === 0}
              />
              <small>
                {code(id)} · {s.formLabel || (autoForm(i) && overrides[i] < 0 && !scan.readings[i].form?.id && formOptions(id,lang).length ? t("Forma ?", "Form ?") : s.region)}
                {s.fallback ? " · IX" : ""}
              </small>
              <strong
                style={{ fontSize: s.name.length > 10 ? "1.23rem" : undefined }}
              >
                {s.name}
              </strong>
              {badges(s)}
              <div className="stats">
                {s.stats.map((v, j) => (
                  <div key={j}>
                    <div className="flex justify-between">
                      <span>{labels[j]}</span>
                      <span>{v}</span>
                    </div>
                    <div className="track">
                      <div
                        style={{
                          width: (v / 255) * 100 + "%",
                          background: color(v),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="total flex justify-between items-center">
                TOTAL <b>{s.total}</b>
              </div>
              <span className="more">
                {t("Ver detalles", "View details")} ›
              </span>
            </button>
          );
        })}
      </section>
      <nav className="grid grid-cols-4">
        {(["battle", "dex", "game", "switch"] as const).map((k) => (
          <button
            key={k}
            aria-current={screen === k ? "page" : undefined}
            onClick={() => {
              search("");
              filterGen(0);
              filterType("");
              paginate(0);
              choose(0);
              show(k);
            }}
          >
            {titles[k]}
          </button>
        ))}
      </nav>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          back();
        }}
        aria-label={titles[screen]}
      >
        <div className="heading flex items-center justify-between">
          <h3>{titles[screen]}</h3>
          <button onClick={back}>‹ {t("Volver", "Back")}</button>
        </div>
        {screen === "tutorial" && <Tutorial lang={lang} android={android} close={home} />}
        {screen === "scan" && android && (
          <Scanner scan={scan} lang={lang} home={home} />
        )}
        {screen === "settings" && (
          <>
            <label className="row language">
              {t("Idioma", "Language")}
              <select value={lang} onChange={e => set({ ...opts, lang: Number(e.target.value) })}>
                <option lang="es" value={0}>Español</option>
                <option lang="en" value={1}>English</option>
                <option lang="pt-BR" value={2}>Português (Brasil)</option>
              </select>
            </label>
            <div className="row">
              {t("Animaciones", "Animations")}
              <button
                role="switch"
                aria-checked={anim}
                onClick={() => set({ ...opts, anim: !anim })}
              >
                {anim ? t("Sí", "On") : t("No", "Off")}
              </button>
            </div>
            <div className="row">
              {t("Juego", "Game")}
              <button onClick={() => show("game")}>{profile(game)} ›</button>
            </div>
            <ArtSettings art={art} lang={lang} />
            <p>
              {android
                ? t(
                    "Detector experimental. Pulsa Leer para calibrarlo durante un combate.",
                    "Experimental scanner. Tap Scan during battle to calibrate.",
                  )
                : t(
                    "1025 especies con sprites de cuerpo completo disponibles sin conexión. Sin captura de pantalla ni reconocimiento automático.",
                    "1025 species with offline full-body sprites. No screen capture or automatic recognition.",
                  )}
            </p>
            <button
              onClick={() => {
                if (live) scan.stop();
                set(initial);
                home();
              }}
            >
              {t("Restablecer demo", "Reset demo")}
            </button>
          </>
        )}
        {screen === "game" && (
          <>
            <p>
              {t(
                "Nacional usa datos de la generación IX. En juegos clásicos, las especies posteriores se marcan con IX y usan esos datos.",
                "National uses Gen IX data. In classic games, later species are marked IX and use Gen IX data.",
              )}
            </p>
            {games.map((g, i) => (
              <button
                className="row"
                key={profile(i)}
                onClick={() => {
                  set({ ...opts, game: i });
                  home();
                }}
              >
                {profile(i)}
                <span>
                  {game === i ? "✓ " : ""} {t("Gen", "Gen")}{" "}
                  {i < 5 ? "III" : i < 8 ? "IV" : "IX"}
                </span>
              </button>
            ))}
          </>
        )}
        {(screen === "dex" || screen === "switch") && (
          <>
            {screen === "switch" && (
              <div className="flex gap-3">
                {role.map((r, i) => (
                  <button
                    key={i}
                    aria-pressed={side === i}
                    onClick={() => choose(i)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
            {live && screen === "switch" && (
              <div className="liveHint">
                {manual[side] ? (
                  <button
                    onClick={() => {
                      pin((old) => old.map((v, j) => (j === side ? 0 : v)));
                      home();
                    }}
                  >
                    {t(
                      "Volver a detección automática",
                      "Resume automatic detection",
                    )}
                  </button>
                ) : (
                  t(
                    "Fija solo este lado. El otro mantiene su modo.",
                    "Pin this side only. The other keeps its mode.",
                  )
                )}
              </div>
            )}
            <input
              type="search"
              aria-label={titles.dex}
              placeholder={t("Nombre o número", "Name or number")}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                paginate(0);
              }}
            />
            <div className="filters">
              <select
                aria-label={t("Generación", "Generation")}
                value={gen}
                onChange={(e) => {
                  filterGen(+e.target.value);
                  paginate(0);
                }}
              >
                <option value={0}>{t("Todas", "All gens")}</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                  <option key={i} value={i}>
                    {t("Gen", "Gen")} {i}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Tipo", "Type")}
                value={type}
                onChange={(e) => {
                  filterType(e.target.value);
                  paginate(0);
                }}
              >
                <option value="">{t("Tipos", "Types")}</option>
                {Object.entries(types).map(([k, v]) => (
                  <option key={k} value={k}>
                    {t(v[0], k)}
                  </option>
                ))}
              </select>
              <span>{list.length} / 1025</span>
            </div>
            {pager}
            {!list.length && (
              <p>
                {t("Sin resultados en esta demo.", "No matches in this demo.")}
              </p>
            )}
            {list.slice(page * 40, page * 40 + 40).map((s) => (
              <button
                className="row"
                key={s.id}
                onClick={() =>
                  screen === "dex" ? open(s.id) : change(side, s.id)
                }
              >
                <span>{code(s.id)}</span>
                <LocalSprite asset={art.pack.get(s.id)} thumb id={s.id} />
                {localized(s, lang)}
                <span>
                  {screen === "switch" && ids[side] === s.id ? "✓" : "›"}
                </span>
              </button>
            ))}
            {pager}
          </>
        )}
        {screen === "detail" && waiting && needsChoice(follow) && megaQuestion(follow)}
        {screen === "detail" && waiting && !needsChoice(follow) && (
          <p>
            {role[follow]} · {t("Buscando…", "Scanning…")}
          </p>
        )}
        {screen === "detail" && !waiting && (
          <div className="text-center">
            <LocalSprite
              key={detail.artId}
              asset={art.pack.get(detail.artId)}
              play={anim}
              id={detail.artId}
            />
            <h3>
              {code(selected)} {detail.name}{detail.formLabel && " · " + detail.formLabel}
            </h3>
            {badges(detail)}
            {following && autoForm(follow) && scan.tied[follow] && (
              <button onClick={() => scan.chooseMega(follow)}>
                {t("Cambiar elección", "Change choice")}
              </button>
            )}
            {choices.length > 0 && (
              <label className="formChoice">
                {t("Forma", "Form")}
                <select
                  value={autoForm(slot) ? overrides[slot] : Math.max(0, overrides[slot])}
                  onChange={e => correct(slot, Number(e.target.value))}
                >
                  {autoForm(slot) && <option value={-1}>{t("Automática", "Automatic")}</option>}
                  <option value={0}>{t("Base", "Base")}</option>
                  {choices.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </label>
            )}
            <p>
              {detail.size} · {detail.region}{!detail.formLabel && " · " + t("Gen", "Gen") + " " + detail.gen} <br />
              {t("Datos", "Data")} · {t("Gen", "Gen")} {detail.g}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {detail.stats.map((v, i) => (
                <div key={i}>
                  {labels[i]}
                  <br />
                  <span style={{ color: color(v) }}>{v}</span>
                </div>
              ))}
            </div>
            <p>
              {t("Habilidades posibles", "Possible abilities")}
              <br />
              <em>{detail.ability}</em>
            </p>
            {detail.hidden && (
              <p>
                {t("Habilidad oculta", "Hidden ability")}
                <br />
                <em>{detail.hidden}</em>
              </p>
            )}
            <p>
              {t("Debilidades por tipo", "Type weaknesses")}
              <br />
              <em>{detail.weak}</em>
            </p>
            <p>
              {t("Resistencias", "Resistances")}
              <br />
              <em>{detail.resist}</em>
            </p>
            <p>
              {t("Inmunidades", "Immunities")}
              <br />
              <em>{detail.immune}</em>
            </p>
            {detail.line !== "—" && <p>
              {t("Familia evolutiva", "Evolution family")}
              <br />
              <em>{detail.line}</em>
            </p>}
            {live && (
              <p>
                {t(
                  "Elige un lado para fijarlo sin detener la captura.",
                  "Pin either side without stopping capture.",
                )}
              </p>
            )}
            <div className="flex justify-center gap-3">
              {role.map((r, i) => (
                <button key={i} onClick={() => change(i, selected)}>
                  {r} {ids[i] === selected ? "✓" : "+"}
                </button>
              ))}
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
