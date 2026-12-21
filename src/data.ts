import pt from "./pt-BR.json" with { type: "json" };

const textPT: Record<string,string> = pt.ui;
const formPT: Record<string,string> = pt.forms;
const abilityPT: Record<string,string> = pt.abilities;
export const translate = (lang: number) => (es: string, en: string) =>
  lang === 2 ? textPT[en] ?? en : lang === 1 ? en : es;

import variants from "./variants.json" with { type: "json" };
import national from "./national.json" with { type: "json" };
import rules from "./rules.json" with { type: "json" };
export const games = [
  "FireRed",
  "LeafGreen",
  "Ruby",
  "Sapphire",
  "Emerald",
  "Platinum",
  "HeartGold",
  "SoulSilver",
  "National",
];
export const types = {
  Grass: ["Planta", "#318947"],
  Poison: ["Veneno", "#9747a9"],
  Fire: ["Fuego", "#c64f19"],
  Flying: ["Volador", "#6968c6"],
  Water: ["Agua", "#2870c1"],
  Electric: ["Eléctrico", "#956700"],
  Ghost: ["Fantasma", "#5950a3"],
  Normal: ["Normal", "#636b81"],
  Dark: ["Siniestro", "#4d485e"],
  Psychic: ["Psíquico", "#bd4176"],
  Fighting: ["Lucha", "#ac4149"],
  Rock: ["Roca", "#877236"],
  Ground: ["Tierra", "#a46036"],
  Bug: ["Bicho", "#647c19"],
  Steel: ["Acero", "#566886"],
  Ice: ["Hielo", "#257e95"],
  Dragon: ["Dragón", "#554bc5"],
  Fairy: ["Hada", "#b34487"],
};
export const color = (n: number) =>
  n < 30
    ? "#ff6377"
    : n < 60
      ? "#ff9450"
      : n < 90
        ? "#ffda44"
        : n < 120
          ? "#acf154"
          : n < 150
            ? "#48d98c"
            : "#44e1d1";
export const code = (id: number) => "#" + String(id).padStart(3, "0");
const order = [
  "Normal",
  "Fighting",
  "Flying",
  "Poison",
  "Ground",
  "Rock",
  "Bug",
  "Ghost",
  "Steel",
  "Fire",
  "Water",
  "Grass",
  "Electric",
  "Psychic",
  "Ice",
  "Dragon",
  "Dark",
  "Fairy",
] as const;
const element = (n: number) => order[n - 1];
const spanish: Record<number, string> = rules.es;
const past: Record<number, number[][]> = rules.past;
const abilities: Record<number, string[]> = rules.abilities;
function abilityName(id: number, lang: number) {
  const [es,en] = abilities[id];
  return lang === 2 ? abilityPT[en] ?? en : lang ? en : es;
}
const mascots: Record<number, number> = {
  3: 0,
  6: 1,
  9: 2,
  25: 3,
  94: 4,
  143: 5,
  196: 6,
  197: 7,
};
const regions = [
  "",
  "Kanto",
  "Johto",
  "Hoenn",
  "Sinnoh",
  "Unova",
  "Kalos",
  "Alola",
  "Galar",
  "Paldea",
];
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .replace(/[^a-z0-9]/g, "");
type Row = [
  string,
  number,
  number,
  number,
  number,
  number[],
  number[],
  number[],
];
export const dex = (national as Row[]).map(
  ([name, gen, parent, height, weight, stats, typeIds, slots], index) => {
    const id = index + 1;
    const es = spanish[id] || name;
    const region =
      id === 808 || id === 809
        ? "—"
        : id >= 899 && id <= 905
          ? "Hisui"
          : regions[gen];
    return {
      id,
      name,
      es,
      region,
      gen,
      parent,
      stats,
      typeIds,
      slots,
      size: height / 10 + " m · " + weight / 10 + " kg",
      sprite: mascots[id] ?? [0, 1, 2, 3, 4, 5, 6, 7][typeIds[0] % 8],
      key: normalize(name) + " " + normalize(es),
    };
  },
);
type Species = (typeof dex)[number];
export const localized = (s: Species, lang: number) => (lang ? s.name : s.es);
export const generation = (game: number) => (game < 5 ? 3 : game < 8 ? 4 : 9);
const children = new Map<number, Species[]>();
for (const s of dex)
  if (s.parent) children.set(s.parent, [...(children.get(s.parent) || []), s]);
function evolution(s: Species, g: number, lang: number) {
  let root = s;
  while (root.parent && dex[root.parent - 1].gen <= g)
    root = dex[root.parent - 1];
  function branch(a: Species): string {
    const next = (children.get(a.id) || [])
      .filter((b) => b.gen <= g)
      .map(branch);
    return (
      localized(a, lang) +
      (next.length
        ? " → " + (next.length === 1 ? next[0] : "(" + next.join(" / ") + ")")
        : "")
    );
  }
  return branch(root);
}
type Variant = [number, string, string, string, number[], number[], number[], number, number];
const forms = variants as unknown as Record<number, Variant>;
function variantName(v: Variant, lang: number) {
  return lang === 2 ? formPT[v[2]] ?? v[2] : lang ? v[2] : v[1];
}
const dancerNames: Record<number, string[]> = {
  8: ["Refinado", "Sensu", "Sensu"], 10: ["Apasionado", "Baile", "Baile"],
  13: ["Animado", "Pom-Pom", "Pom-Pom"], 14: ["Plácido", "Pa’u", "Pa’u"],
};
const bySpecies = new Map<number, number[]>();
for (const [key, [id]] of Object.entries(forms)) {
  const list = bySpecies.get(id) ?? [];
  list.push(Number(key));
  bySpecies.set(id, list);
}
bySpecies.set(741, [10, 13, 14, 8]);
export function formOptions(id: number, lang: number) {
  return (bySpecies.get(id) ?? []).map(key => ({
    key, label: id === 741 ? dancerNames[key][lang] : variantName(forms[key],lang),
  }));
}
export function forGame(s: Species, game: number, lang = 0, style = 0) {
  // Validate both keys: a pending species change can retain the previous form.
  // Identical Mega Meowstic art. Stats and types match, sex is unknown.
  const sharedMega = s.id === 678 && style === 11020;
  if (sharedMega) style = 10314;
  const variant = forms[style]?.[0] === s.id ? forms[style] : undefined;
  const formLabel = sharedMega ? "Mega" : variant ? variantName(variant,lang)
    : s.id === 741 ? dancerNames[style]?.[lang] ?? "" : "";
  const fallback = (variant ? 9 : s.gen) > generation(game);
  const g = fallback ? 9 : generation(game);
  const stats = [...(variant?.[4] ?? s.stats)],
    slots = [...(variant?.[6] ?? s.slots)];
  const dancer = s.id === 741 && [8, 10, 13, 14].includes(style);
  let ids = dancer ? [style, 3] : variant?.[5] ?? s.typeIds;
  // Revert changes from newest to oldest, including each record's final generation.
  for (const [until, field, index, value] of past[s.id] || []) {
    if (until < g) continue;
    if (field === 2) ids = value ? [index, value] : [index];
    else (field === 0 ? stats : slots)[index] = value;
  }
  const effects = order.slice(0, g < 6 ? 17 : 18).map((type, i) => {
    let factor = 1;
    for (const id of ids) {
      const old = rules.oldChart.find(
        ([a, d, , end]) => a === i + 1 && d === id && end >= g,
      );
      factor *= (old ? old[2] : rules.chart[i + 1][id]) / 100;
    }
    return { type, factor };
  });
  const describe = (values: number[]) =>
    effects
      .filter((e) => values.includes(e.factor))
      .map((e) => translate(lang)(types[e.type][0], e.type) + " ×" + e.factor)
      .join(" · ") || "—";
  return {
    ...s,
    name: localized(s, lang),
    formLabel,
    // Keep regional and Mega artwork separate from national and imported sprites.
    artId: variant ? style : dancer ? 11000 + style : s.id,
    region: variant?.[3] || (!lang && s.region === "Unova" ? "Teselia" : s.region),
    // G-Max weights are unknown. The data source uses a placeholder.
    size: variant && style>=10195 && style<=10228 ? variant[7]/10 + " m · ? kg"
      : variant && variant[7] && variant[8] ? variant[7]/10 + " m · " + variant[8]/10 + " kg" : s.size,
    typeIds: ids, slots,
    stats,
    types: ids.map(element),
    fallback,
    g,
    total: stats.reduce((a, b) => a + b, 0),
    ability:
      slots
        .slice(0, 2)
        .filter(Boolean)
        .map((n) => abilityName(n,lang))
        .join(" / ") || "—",
    hidden: g >= 5 && slots[2] ? abilityName(slots[2],lang) : "",
    weak: describe([2, 4]),
    resist: describe([0.25, 0.5]),
    immune: describe([0]),
    line: variant ? "—" : evolution(s, g, lang),
  };
}
export function findSpecies(q: string) {
  const raw = q.trim().replace(/^#/, "");
  if (!raw) return dex;
  if (/^\d+$/.test(raw))
    return dex[Number(raw) - 1] ? [dex[Number(raw) - 1]] : [];
  const key = normalize(raw);
  return key ? dex.filter((s) => s.key.includes(key)) : [];
}
