import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/latin-600.css";
import "@fontsource/pixelify-sans/latin-700.css";
import "./style.css";
import { dex, types, code, forGame, color, findSpecies, games } from "./data";
import { Sprite } from "./Sprite";

const initial = { lang: 0, game: 0, anim: true, ids: [3, 6] };
function boot() {
  try {
    return JSON.parse(localStorage.getItem("ph.v1") || "null") ?? initial;
  } catch {
    return initial;
  }
}
type Screen = "battle" | "dex" | "game" | "settings" | "switch" | "detail";
function App() {
  const [opts, set] = useState<typeof initial>(boot);
  const { lang, game, ids, anim } = opts;
  const t = (es: string, en: string) => (lang ? en : es);
  const [screen, show] = useState<Screen>("battle");
  const [side, choose] = useState(0);
  const [query, search] = useState("");
  const [selected, select] = useState(3);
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
    battle: t("Combate", "Battle"),
    dex: "Pokédex",
    game: t("Juegos", "Games"),
    switch: t("Cambiar", "Switch"),
    settings: t("Ajustes", "Settings"),
    detail: t("Detalles", "Details"),
  };
  const lookup = (id: number) =>
    forGame(
      dex.find((s) => s.id === id)!,
      game,
    );
  const detail = lookup(selected);
  function open(id: number) {
    select(id);
    from(screen);
    show("detail");
  }
  function change(i: number, id: number) {
    set({ ...opts, ids: ids.map((v, j) => (j === i ? id : v)) });
    home();
  }
  const list = findSpecies(query);
  const back = () => show(screen === "detail" ? origin : "battle");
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
          {games[game]} ▾
        </button>
        <span className="demo">DEMO</span>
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
          const s = lookup(id);
          return (
            <button
              className="card"
              key={i}
              onClick={() => open(id)}
              aria-label={role[i] + " · " + s.name}
            >
              <h2>{role[i]}</h2>
              <Sprite n={s.sprite} flip={!!i} />
              <small>
                {code(id)} · {id < 152 ? "Kanto" : "Johto"}
              </small>
              <strong>{s.name}</strong>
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
        {screen === "settings" && (
          <>
            <div className="row">
              {t("Idioma", "Language")}
              <button onClick={() => set({ ...opts, lang: 1 - lang })}>
                {lang ? "Español" : "English"}
              </button>
            </div>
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
              <button onClick={() => show("game")}>{games[game]} ›</button>
            </div>
            <p>
              {t(
                "Simulación local con 8 especies y sprites de ejemplo. Sin captura de pantalla ni reconocimiento automático.",
                "Local simulation with 8 species and placeholder sprites. No screen capture or automatic recognition.",
              )}
            </p>
            <button
              onClick={() => {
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
                "Perfiles de demostración · Datos base de las generaciones III y IV.",
                "Demo profiles · Generation III and IV base data.",
              )}
            </p>
            {games.map((g, i) => (
              <button
                className="row"
                key={g}
                onClick={() => {
                  set({ ...opts, game: i });
                  home();
                }}
              >
                {g}
                <span>
                  {game === i ? "✓ " : ""}Gen {i < 5 ? "III" : "IV"}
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
            <input
              type="search"
              aria-label={titles.dex}
              placeholder={t("Nombre o número", "Name or number")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!list.length && (
              <p>
                {t("Sin resultados en esta demo.", "No matches in this demo.")}
              </p>
            )}
            {list.map((s) => (
              <button
                className="row"
                key={s.id}
                onClick={() =>
                  screen === "dex" ? open(s.id) : change(side, s.id)
                }
              >
                <span>{code(s.id)}</span>
                {s.name}
                <span>
                  {screen === "switch" && ids[side] === s.id ? "✓" : "›"}
                </span>
              </button>
            ))}
          </>
        )}
        {screen === "detail" && (
          <div className="text-center">
            <Sprite n={detail.sprite} />
            <h3>
              {code(selected)} {detail.name}
            </h3>
            {badges(detail)}
            <p>
              {detail.size} · {selected < 152 ? "Kanto" : "Johto"}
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
              <em>{detail.ability[lang]}</em>
            </p>
            <p>
              {t("Debilidades por tipo", "Type weaknesses")}
              <br />
              <em>{detail.weak[lang]}</em>
            </p>
            <p>
              {t("Evolución", "Evolution")}
              <br />
              <em>{detail.line}</em>
            </p>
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
