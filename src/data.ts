export const games = [
  "FireRed",
  "LeafGreen",
  "Ruby",
  "Sapphire",
  "Emerald",
  "Platinum",
  "HeartGold",
  "SoulSilver",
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
};
export type Species = {
  id: number;
  name: string;
  types: (keyof typeof types)[];
  stats: number[];
  size: string;
  ability: string[];
  line: string;
  weak: string[];
  sprite: number;
};
export const dex: Species[] = [
  {
    id: 3,
    name: "Venusaur",
    types: ["Grass", "Poison"],
    stats: [80, 82, 83, 100, 100, 80],
    size: "2 m · 100 kg",
    ability: ["Espesura", "Overgrow"],
    line: "Bulbasaur → Ivysaur → Venusaur",
    weak: [
      "Fuego · Hielo · Volador · Psíquico",
      "Fire · Ice · Flying · Psychic",
    ],
    sprite: 0,
  },
  {
    id: 6,
    name: "Charizard",
    types: ["Fire", "Flying"],
    stats: [78, 84, 78, 109, 85, 100],
    size: "1.7 m · 90.5 kg",
    ability: ["Mar llamas", "Blaze"],
    line: "Charmander → Charmeleon → Charizard",
    weak: ["Roca ×4 · Agua · Eléctrico", "Rock ×4 · Water · Electric"],
    sprite: 1,
  },
  {
    id: 9,
    name: "Blastoise",
    types: ["Water"],
    stats: [79, 83, 100, 85, 105, 78],
    size: "1.6 m · 85.5 kg",
    ability: ["Torrente", "Torrent"],
    line: "Squirtle → Wartortle → Blastoise",
    weak: ["Planta · Eléctrico", "Grass · Electric"],
    sprite: 2,
  },
  {
    id: 25,
    name: "Pikachu",
    types: ["Electric"],
    stats: [35, 55, 30, 50, 40, 90],
    size: "0.4 m · 6 kg",
    ability: ["Electricidad estática", "Static"],
    line: "Pichu → Pikachu → Raichu",
    weak: ["Tierra", "Ground"],
    sprite: 3,
  },
  {
    id: 94,
    name: "Gengar",
    types: ["Ghost", "Poison"],
    stats: [60, 65, 60, 130, 75, 110],
    size: "1.5 m · 40.5 kg",
    ability: ["Levitación", "Levitate"],
    line: "Gastly → Haunter → Gengar",
    weak: [
      "Tierra · Psíquico · Fantasma · Siniestro",
      "Ground · Psychic · Ghost · Dark",
    ],
    sprite: 4,
  },
  {
    id: 143,
    name: "Snorlax",
    types: ["Normal"],
    stats: [160, 110, 65, 65, 110, 30],
    size: "2.1 m · 460 kg",
    ability: ["Inmunidad / Sebo", "Immunity / Thick Fat"],
    line: "Munchlax → Snorlax",
    weak: ["Lucha", "Fighting"],
    sprite: 5,
  },
  {
    id: 196,
    name: "Espeon",
    types: ["Psychic"],
    stats: [65, 65, 60, 130, 95, 110],
    size: "0.9 m · 26.5 kg",
    ability: ["Sincronía", "Synchronize"],
    line: "Eevee → Espeon",
    weak: ["Bicho · Fantasma · Siniestro", "Bug · Ghost · Dark"],
    sprite: 6,
  },
  {
    id: 197,
    name: "Umbreon",
    types: ["Dark"],
    stats: [95, 65, 110, 60, 130, 65],
    size: "1 m · 27 kg",
    ability: ["Sincronía", "Synchronize"],
    line: "Eevee → Umbreon",
    weak: ["Lucha · Bicho", "Fighting · Bug"],
    sprite: 7,
  },
];
export function forGame(s: Species, game: number) {
  const stats = s.stats;
  return {
    ...s,
    stats,
    total: stats.reduce((a, b) => a + b, 0),
    line: game < 5 && s.id === 143 ? "Snorlax" : s.line,
  };
}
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
export const findSpecies = (q: string) =>
  dex.filter((s) =>
    (code(s.id) + " " + s.name.toLowerCase()).includes(q.trim().toLowerCase()),
  );
