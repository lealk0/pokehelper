// Original demo mascots. Each character is one pixel, with per-species palettes.
const leaf = [
  ".............ooo....",
  "......ooo...oaabo...",
  ".....oaaabooabbbo...",
  "......obbbobbooo....",
  ".......ooobo........",
  ".....ooooobooo......",
  "...ooaabbbbbccoo....",
  "..oaaabbbbbbcccco...",
  ".oabbdbbbbooooooo...",
  ".obbddbbboffffefto..",
  "oabbbbbbofftffefto..",
  "obbbcccoffftfffffo..",
  "occoooocofffffrrfo..",
  ".oobbbboocffffffo...",
  "..oabbocccoooooo....",
  ".obbboccocbo.obbo...",
  ".oooo.oo.ooo.oooo...",
];
const bird = [
  "............oo......",
  "........o..oao......",
  ".......obaoaao......",
  "......obbaaaboo.....",
  ".....oaaabbbbbo..ooo",
  "....obbbbbbbbboooaao",
  "ooo.obbbetfbbbobaabo",
  "oaaoobbbttfbbbobboo.",
  "obbaobbbbbbddobbco..",
  ".ocbboobbbbbbobco...",
  "..occcobfffbbcco....",
  "...ooobfffffbbo.....",
  "..oabcobfffbbbo.....",
  ".oabbcocbbbcco......",
  "..ooocooooooo.......",
  ".....odo..odo.......",
  "....oddo.oddo.......",
];
const orb = [
  ".........oo.........",
  "........oabo........",
  ".......oabco........",
  "....ooooccoooo......",
  "...oaabbbbbbbbo.....",
  "..oabbbbbbbbbbbo....",
  ".oabbbbbbbbbbbbbo...",
  ".obbbbbetbbbbbetbo..",
  ".obbbbbttbbdbbttbo..",
  "..obbbrrbbbbbbrro...",
  "...ocbbbbbbbbcco....",
  "....occoooccco......",
  "...oabo...obo.......",
  "....oo.....o........",
];
const palettes = [
  "c6fa71 74bd36 307249 f8d753 ffffff fce4a4 ff9680",
  "ffdb54 ff833e d14332 ffc434 ffffff fff3bb ff9078",
  "bcfaff 4abaf5 335eb5 8fe4ff ffffff fff2cb ff9589",
  "fffca1 ffcd48 e28b25 ff6530 ffffff fffa9d ff7448",
  "daabfa 9971db 6740a3 fece79 ffffff fefefe ee8fae",
  "95e6d2 419f99 28717b f5c686 ffffff fceabc e8a68f",
  "ffd0ea e091db b465bc ef4876 ffffff f5d1fd f07897",
  "ffda48 606482 383b54 ffc635 ffffff f6d55f f7a060",
];
export function Sprite({ n, flip = false }: { n: number; flip?: boolean }) {
  const pixels = [leaf, bird, leaf, orb, orb, leaf, bird, orb][n];
  const colors = ["050916", "100e24", ...palettes[n].split(" ")];
  return (
    <svg
      className="sprite"
      viewBox="0 0 20 18"
      shapeRendering="crispEdges"
      aria-hidden
    >
      <g transform={flip ? "translate(20 0) scale(-1 1)" : undefined}>
        {pixels.map((row, y) => (
          <g key={y}>
            {[...row].map(
              (k, x) =>
                k !== "." && (
                  <rect
                    key={x}
                    x={x}
                    y={y + 17 - pixels.length}
                    width="1"
                    height="1"
                    fill={"#" + colors["otabcdefr".indexOf(k)]}
                  />
                ),
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
