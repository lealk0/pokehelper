import React, { useRef, useState } from "react";
import { dex, localized, findSpecies, code } from "./data";
import {
  blank,
  slots,
  validTeam,
  iconKey,
  identifyIcon,
  type Team,
  type Member,
  type Box,
} from "./team";

import { iconScore } from "./team";
const getCatalog = async () =>
  (await import("./gallery.json")).default.map((icon, i) => ({
    id: i + 1,
    icon,
  }));

export const emptyTeam = (): Team => ({ area: [], known: [], members: [] });
export function readTeams(): Record<string, Team> {
  try {
    return JSON.parse(localStorage.getItem("ph.teams") || "{}") || {};
  } catch {
    return {};
  }
}
function crop(
  image: HTMLImageElement,
  [x, y, r, b]: Box,
  w: number,
  h: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = w === 48;
  ctx.drawImage(
    image,
    x * image.naturalWidth,
    y * image.naturalHeight,
    (r - x) * image.naturalWidth,
    (b - y) * image.naturalHeight,
    0,
    0,
    w,
    h,
  );
  return ctx;
}
function strip(image: HTMLImageElement, box: Box) {
  const ctx = crop(image, box, 504, 120);
  const pixels = ctx.getImageData(0, 0, 504, 120);
  // Black letters on white for the high-contrast Añil menu.
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v =
      Math.min(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]) > 150
        ? 0
        : 255;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas.toDataURL("image/png").split(",")[1];
}
function style([x, y, r, b]: Box) {
  return {
    left: x * 100 + "%",
    top: y * 100 + "%",
    width: (r - x) * 100 + "%",
    height: (b - y) * 100 + "%",
  };
}
export function TeamPanel({
  image,
  team,
  lang,
  read,
  commit,
  close,
  refresh,
}: {
  image: string;
  team: Team;
  lang: number;
  read: (crops: string[]) => Promise<string[]>;
  commit: (v: Team) => boolean;
  close: () => void;
  refresh: () => void;
}) {
  const t = (a: string, b: string) => (lang ? b : a);
  const img = useRef<HTMLImageElement>(null);
  const start = useRef<number[] | null>(null);
  const [area, setArea] = useState<Box>(team.area);
  const [rows, setRows] = useState<Member[] | null>(null);
  const [thumbs, show] = useState<string[]>([]);
  const [busy, wait] = useState(false),
    [message, report] = useState("");
  const [slot, pick] = useState(-1),
    [q, search] = useState("");
  const [catalog, index] = useState<Team["known"]>([]);
  const selectedIcon = rows?.[slot]?.icon;
  const suggestions = React.useMemo(
    () =>
      selectedIcon
        ? catalog
            .map((v) => ({ id: v.id, score: iconScore(selectedIcon, v.icon) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .map((v) => dex[v.id - 1])
        : [],
    [selectedIcon],
  );
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(),
      limit = (v: number) => Math.max(0, Math.min(1, v));
    return [
      limit((e.clientX - r.left) / r.width),
      limit((e.clientY - r.top) / r.height),
    ];
  };
  function draw(e: React.PointerEvent<HTMLDivElement>) {
    if (!start.current || busy) return;
    const [x, y] = start.current,
      [r, b] = point(e);
    if (Math.abs(x - r) > 0.26 && Math.abs(y - b) > 0.26)
      setArea([Math.min(x, r), Math.min(y, b), Math.max(x, r), Math.max(y, b)]);
  }
  function center() {
    const el = img.current!;
    const ratio = el.naturalWidth / el.naturalHeight;
    const w = Math.min(1, 4 / 3 / ratio),
      h = Math.min(1, (ratio * 3) / 4);
    setArea([(1 - w) / 2, (1 - h) / 2, (1 + w) / 2, (1 + h) / 2]);
  }
  async function scan() {
    if (!img.current?.naturalWidth || !area.length || busy) return;
    wait(true);
    report("");
    try {
      const catalog = await getCatalog();
      index(catalog);
      const el = img.current,
        regions = slots(area);
      const icons = regions.map((s) => crop(el, s.sprite, 48, 48));
      show(icons.map((i) => i.canvas.toDataURL()));
      const names = await read(regions.map((s) => strip(el, s.name))).catch(
        () => {
          report(
            t("Revisa los apodos manualmente.", "Check nicknames manually."),
          );
          return [] as string[];
        },
      );
      setRows(
        icons.map((ctx, i) => {
          const icon = iconKey(ctx.getImageData(0, 0, 48, 48).data);
          const nickname = (names[i] || "")
            .replace(/[♀♂]/g, "")
            .trim()
            .slice(0, 30);
          const id =
            identifyIcon(icon, team.known) || identifyIcon(icon, catalog);
          return { nickname, id, icon };
        }),
      );
    } catch {
      report(
        t(
          "Actualiza la captura e inténtalo otra vez.",
          "Refresh and try again.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  function change(i: number, patch: Partial<Member>) {
    setRows((old) => old!.map((m, j) => (i === j ? { ...m, ...patch } : m)));
  }
  function save() {
    if (!rows || !validTeam(rows)) return;
    const members = rows.filter((m) => m.id);
    const known = team.known.slice();
    for (const { id, icon } of members)
      if (icon) {
        const old = known.findIndex((s) => s.icon === icon);
        if (old !== -1) known.splice(old, 1);
        known.push({ id, icon });
      }
    if (!commit({ area, members, known: known.slice(-300) }))
      report(t("Sin espacio para guardar.", "Unable to save."));
  }
  return (
    <div className="party">
      {!rows ? (
        <>
          <p>
            {t(
              "Abre el equipo en Añil y pulsa Actualizar. Si los recuadros no coinciden, arrastra de esquina a esquina sobre toda la pantalla del juego, sin bordes negros.",
              "Open your party in Añil and refresh. Drag across the entire game screen without black bars to align the boxes.",
            )}
          </p>
          <div
            className="shot"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = point(e);
            }}
            onPointerMove={draw}
            onPointerUp={(e) => {
              draw(e);
              start.current = null;
            }}
            onPointerCancel={() => (start.current = null)}
          >
            <img
              ref={img}
              src={image}
              alt="Equipo"
              draggable={false}
              onLoad={() => {
                if (!area.length) center();
              }}
            />
            {!!area.length &&
              slots(area).map(({ sprite, name }, i) => (
                <React.Fragment key={i}>
                  <i style={style(sprite)} />
                  <i style={style(name)} />
                </React.Fragment>
              ))}
          </div>
          <div className="flex justify-between">
            <button disabled={busy} onClick={refresh}>
              {t("Actualizar", "Refresh")}
            </button>
            <button disabled={busy} onClick={center}>
              4:3
            </button>
            <button disabled={busy} onClick={() => setArea([0, 0, 1, 1])}>
              {t("Completa", "Full")}
            </button>
          </div>
          <button
            className="primary"
            disabled={!area.length || busy}
            onClick={scan}
          >
            {busy
              ? t("Leyendo…", "Reading…")
              : t("Escanear equipo", "Scan party")}
          </button>
          {team.members.length > 0 && (
            <button
              onClick={() => {
                setRows([
                  ...team.members,
                  ...Array.from({ length: 6 - team.members.length }, blank),
                ]);
                show([]);
              }}
              disabled={busy}
            >
              {t("Editar guardados", "Edit saved team")}
            </button>
          )}
        </>
      ) : (
        <>
          <p>
            {t(
              "Comprueba los apodos y las especies. Toca una especie para corregirla. Usa × para quitar un hueco.",
              "Review nicknames and species. Tap to correct a species. Use × to clear a slot.",
            )}
          </p>
          {rows.map((row, i) => (
            <div key={i}>
              <div className="partyRow">
                {thumbs[i] ? (
                  <img alt={String(i + 1)} src={thumbs[i]} />
                ) : (
                  <span>{i + 1}</span>
                )}
                <input
                  aria-label={"Alias " + (i + 1)}
                  maxLength={30}
                  value={row.nickname}
                  placeholder={t("Apodo", "Nickname")}
                  onChange={(e) => change(i, { nickname: e.target.value })}
                />
                <button
                  className="pick"
                  onClick={() => {
                    pick(slot === i ? -1 : i);
                    search("");
                  }}
                >
                  {row.id
                    ? localized(dex[row.id - 1], lang)
                    : t("Elegir", "Choose")}{" "}
                  ▾
                </button>
                <button
                  aria-label={"× " + (i + 1)}
                  onClick={() => {
                    change(i, { nickname: "", id: 0 });
                    pick(-1);
                  }}
                >
                  ×
                </button>
              </div>
              {slot === i && (
                <div>
                  <input
                    autoFocus
                    type="search"
                    value={q}
                    placeholder={t("Especie o número", "Species or number")}
                    onChange={(e) => search(e.target.value)}
                  />
                  {!q.trim() && suggestions.length > 0 && (
                    <small>
                      {t("Sugerencias visuales", "Visual suggestions")}
                    </small>
                  )}
                  {(q.trim() ? findSpecies(q) : suggestions)
                    .slice(0, 5)
                    .map((s) => (
                      <button
                        className="row"
                        key={s.id}
                        onClick={() => {
                          change(i, { id: s.id });
                          pick(-1);
                        }}
                      >
                        {code(s.id)} {localized(s, lang)}
                      </button>
                    ))}
                </div>
              )}
            </div>
          ))}
          {!validTeam(rows) && (
            <p>
              {t(
                "Cada integrante necesita una especie y un apodo diferente.",
                "Each member needs a species and a unique nickname.",
              )}
            </p>
          )}
          <button
            className="primary"
            onClick={save}
            disabled={!validTeam(rows) || slot >= 0}
          >
            {t("Confirmar equipo", "Confirm party")}
          </button>
          <button
            onClick={() => {
              setRows(null);
              pick(-1);
            }}
          >
            {t("Repetir", "Retry")}
          </button>
        </>
      )}
      <div role="status">{message}</div>
      <button disabled={busy} onClick={close}>
        {t("Cancelar", "Cancel")}
      </button>
    </div>
  );
}
