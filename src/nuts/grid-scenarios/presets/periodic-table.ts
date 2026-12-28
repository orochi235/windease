import { type Preset, type PresetNode, type RootPresetNode, styled, titles } from '../../preset.js';
import { at, type Halves } from './nodes.js';

// Periodic table, 118 elements, 18 groups.
const ELEMENTS = (
  'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se ' +
  'Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy ' +
  'Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf ' +
  'Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'
).split(' ');
/** A run of consecutive elements on one row: `[row, first group, from, to]`, groups 1-based. */
type Run = readonly [row: number, group: number, from: string, to: string];

const elementsAt = (runs: readonly Run[]): PresetNode[] =>
  runs.flatMap(([row, group, from, to]) =>
    ELEMENTS.slice(ELEMENTS.indexOf(from), ELEMENTS.indexOf(to) + 1).map((sym, i) =>
      at({ id: `el-${sym}` }, group - 1 + i, row),
    ),
  );

/** Periods 1–7 as rows 0–6, the f-block left out. */
const MAIN_RUNS: Run[] = [
  [0, 1, 'H', 'H'],
  [0, 18, 'He', 'He'],
  [1, 1, 'Li', 'Be'],
  [1, 13, 'B', 'Ne'],
  [2, 1, 'Na', 'Mg'],
  [2, 13, 'Al', 'Ar'],
  [3, 1, 'K', 'Kr'],
  [4, 1, 'Rb', 'Xe'],
  [5, 1, 'Cs', 'Ba'],
  [5, 4, 'Hf', 'Rn'],
  [6, 1, 'Fr', 'Ra'],
  [6, 4, 'Rf', 'Og'],
];

/** The lanthanides and actinides, from group 3 on. */
const F_RUNS: Run[] = [
  [0, 3, 'La', 'Lu'],
  [1, 3, 'Ac', 'Lr'],
];

/** Every element sits at its group and period; the symbols on them are data. */
function periodicTable(): Halves {
  const mechanics: RootPresetNode = {
    id: 'periodic',
    strategy: 'strip',
    config: { axis: 'y', fill: true, gap: 16, padding: 8, accepts: false },
    children: [
      {
        id: 'main-table',
        kind: 'group',
        strategy: 'grid',
        config: { cols: 18, gap: 2, reorder: true, drop: { cell: true } },
        children: [
          ...elementsAt(MAIN_RUNS),
          at({ id: 'lanthanides-ref', lock: { move: true } }, 2, 5),
          at({ id: 'actinides-ref', lock: { move: true } }, 2, 6),
        ],
      },
      {
        id: 'f-block',
        kind: 'group',
        strategy: 'grid',
        config: { cols: 18, gap: 2 },
        placement: { size: { h: 96 } },
        children: elementsAt(F_RUNS),
      },
    ],
  };
  const nodes = titles({
    'main-table': 'Periods 1–7',
    'f-block': 'f-block',
    'lanthanides-ref': '57–71',
    'actinides-ref': '89–103',
    ...Object.fromEntries(ELEMENTS.map((sym) => [`el-${sym}`, sym])),
  });
  for (const [category, runs] of Object.entries(ELEMENT_CATEGORIES)) {
    for (const run of runs.split(' ')) {
      const [from, to = from] = run.split('..') as [string, string?];
      for (const sym of ELEMENTS.slice(ELEMENTS.indexOf(from), ELEMENTS.indexOf(to) + 1)) {
        nodes[`el-${sym}`]!.className = `pt-${category}`;
      }
    }
  }
  nodes['lanthanides-ref']!.className = 'pt-lanthanide pt-ref';
  nodes['actinides-ref']!.className = 'pt-actinide pt-ref';
  return { mechanics, data: { nodes } };
}

/** Each element's category, for the table's colors. Symbols run from `from` to `to` where written `from..to`. */
const ELEMENT_CATEGORIES: Record<string, string> = {
  alkali: 'Li Na K Rb Cs Fr',
  alkaline: 'Be Mg Ca Sr Ba Ra',
  transition: 'Sc..Zn Y..Cd Hf..Hg Rf..Cn',
  'post-transition': 'Al Ga In Sn Tl Pb Bi Po Nh Fl Mc Lv',
  metalloid: 'B Si Ge As Sb Te',
  nonmetal: 'H C N O P S Se',
  halogen: 'F Cl Br I At Ts',
  noble: 'He Ne Ar Kr Xe Rn Og',
  lanthanide: 'La..Lu',
  actinide: 'Ac..Lr',
};

const PERIODIC_CSS = `
& { background: #fff; }
.xg-group { background: none; }
.xg-group__title { color: #555; font: 600 11px system-ui, sans-serif; }
.xg-tile {
  align-items: center;
  justify-content: center;
  border: 1px solid rgb(0 0 0 / 20%);
  border-radius: 0;
  background: #eee;
  color: #000;
  font: bold 14px 'Helvetica Neue', Arial, sans-serif;
}
.xg-tile.pt-ref { font-size: 10px; font-weight: normal; }
.pt-alkali { background: #ff6666; }
.pt-alkaline { background: #ffdead; }
.pt-transition { background: #ffc0c0; }
.pt-post-transition { background: #cccccc; }
.pt-metalloid { background: #cccc99; }
.pt-nonmetal { background: #a0ffa0; }
.pt-halogen { background: #ffff99; }
.pt-noble { background: #c0ffff; }
.pt-lanthanide { background: #ffbfff; }
.pt-actinide { background: #ff99cc; }
`;

export const PERIODIC_PRESETS: Preset[] = [
  styled(
    {
      id: 'periodic-table',
      source:
        'IUPAC periodic table: 18 groups, the gap over groups 3–12 in periods 1–3, and the detached f-block',
      stress:
        'every element at an explicit cell with the holes in periods 1–3 left empty, and a second grid aligned to the first by the same cells',
      description:
        'The standard periodic table lays out the 118 chemical elements in 18 columns (groups) and 7 rows (periods), leaving gaps at the top where the first three rows hold fewer elements. The lanthanides and actinides, which belong in rows 6 and 7, are pulled out into two separate rows beneath the main table so that it does not become 32 columns wide.',
      viewport: { w: 1080, h: 600 },
      ...periodicTable(),
    },
    PERIODIC_CSS,
  ),
];
