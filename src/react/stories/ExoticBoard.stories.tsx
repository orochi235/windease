export default { title: 'Exotic / Board' };

import type { Story } from '@ladle/react';
import {
  type CSSProperties,
  createContext,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { elementFrame } from '../../element-frame.js';
import {
  asNodeId,
  bow,
  createNode,
  driveWithRaf,
  type LayoutItem,
  type LayoutStrategy,
  type NodeId,
  Store,
  stripStrategy,
  swell,
  tilt,
  warp,
} from '../../index.js';
import { onScreen } from '../../space.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  FocusProvider,
  GeometryProvider,
  Provider,
  StrategyRegistryProvider,
  useChannelsForSelf,
  useChildren,
  useDragState,
  useDropTarget,
  useStore,
} from '../index.js';
import { motifFor, motifGroundOffset } from './board-art.js';
import {
  type CardKind,
  cardPool,
  EXPANSIONS,
  MANA,
  MANA_TYPES,
  type Mana,
  type PoolCard,
} from './board-cards/index.js';
import './windease.css';
import './exotic-board.css';
import './board-cards/card-type.css';

/**
 * A duel board for a card game that does not exist: two players facing each
 * other across a table drawn in perspective, a hand fanned at the near edge,
 * and three piles on a rail. Nothing here knows the rules — it is the layout
 * that is being shown.
 *
 * Every band is `stripStrategy` under `warp`. The table bands add `tilt`, so
 * their rects arrive already in screen space and a drop lands in the band the
 * card looks like it is over. The hand adds `bow` and `swell` and asks for the
 * `pointer` input, so it fans and parts under the cursor.
 */

/**
 * The camera the whole table shares, so the four bands agree on one horizon.
 * A gentle camera on purpose. `tilt` is perspective strength, and `horizon`
 * is how far the far edge converges: push the horizon up and the projection
 * compresses height much harder than it scales width, which leaves each row
 * fitted into a box far shorter than the one it was placed in, and the table
 * grows gaps between its rows.
 */
const CAMERA = { tilt: 0.42, horizon: 0.45 };

/** An aura riding on a unit is drawn as a tab on its host. */
const CHIP = { w: 20, h: 26 };
const CHIP_ASPECT = CHIP.w / CHIP.h;

function auraItem(item: LayoutItem): LayoutItem {
  const { turn: _turn, ...hints } = item.hints ?? {};
  return { ...item, hints: { ...hints, preferredSize: CHIP, aspect: CHIP_ASPECT } };
}

const auraStrip: LayoutStrategy<void, string> = {
  ...stripStrategy,
  name: 'aura-strip',
  layout({ preview, items, ...input }) {
    return stripStrategy.layout({
      ...input,
      items: items.map(auraItem),
      ...(preview
        ? {
            preview: {
              ...preview,
              ...(preview.insertItem ? { insertItem: auraItem(preview.insertItem) } : {}),
            },
          }
        : {}),
    });
  },
};

const handStrip: LayoutStrategy<void, string> = {
  ...stripStrategy,
  layout(input) {
    const { preview } = input;
    if (!preview || preview.reorder) return stripStrategy.layout(input);
    const asHandCard = (item: LayoutItem): LayoutItem => ({
      ...item,
      hints: { ...item.hints, preferredSize: HAND_CARD, aspect: CARD_RATIO },
    });
    return stripStrategy.layout({
      ...input,
      items: input.items.map((item) => (item.id === preview.insertId ? asHandCard(item) : item)),
      preview: {
        ...preview,
        ...(preview.insertItem ? { insertItem: asHandCard(preview.insertItem) } : {}),
      },
    });
  },
};

const STRATEGIES = {
  /**
   * The table: one surface carrying every row, projected once. All four rows
   * are children of it, so they converge together on a single plane. Each row
   * then lays out in the same logical box (`BAND_W` × `BAND_H`) and is fitted
   * uniformly into the width the projection left it, which is what makes a far
   * card smaller than a near one without being a different shape.
   */
  tableau: warp(stripStrategy, [tilt(CAMERA)]) as never,
  /**
   * The near player's hand: bent onto a curve, then magnified under the cursor.
   * Measured, not guessed — `reach` is what decides how many cards the cursor
   * touches at once, and at 260 it lifted fifteen of seventeen and covered the
   * table. At 80 it takes five, and `gain` puts the one under the cursor at
   * about 500px. `lift` is half the growth, which pins the grown card's bottom
   * edge to the surface instead of letting it hang below.
   */
  hand: warp(handStrip, [bow(0.3), swell({ reach: 80, gain: 3.4, lift: 178 })]) as never,
  /** Bands, columns and the pile rail, which are ordinary strips. */
  strip: stripStrategy as never,
  'aura-strip': auraStrip as never,
};

const TABLE = asNodeId('table');
const MAIN = asNodeId('main');
const TABLEAU = asNodeId('tableau');
const RAIL = asNodeId('rail');
const OPP_HAND = asNodeId('opp-hand');
const OPP_FIELD = asNodeId('opp-field');
const OPP_LAND = asNodeId('opp-land');
const YOUR_FIELD = asNodeId('your-field');
const YOUR_LAND = asNodeId('your-land');
const YOUR_HAND = asNodeId('your-hand');

/** The bands a card of yours may be dropped into. */
const YOURS: NodeId[] = [YOUR_FIELD, YOUR_LAND, YOUR_HAND];

/** Magic's own proportion: a card is 63mm by 88mm. Every card on this board is
 *  drawn to it, and none of them derives a height from the box it landed in —
 *  each carries `aspect`, so `crossAlign` sizes the cross axis from the ratio
 *  rather than stretching the card to fill its row. */
const CARD_RATIO = 63 / 88;
const card = (h: number) => ({ w: Math.round(h * CARD_RATIO), h });

/** On the table. */
const CARD = card(150);
/**
 * In your hand. Sized so the card the cursor magnifies still fits the band:
 * `bow` turns it ~13.5° and `swell` grows it by `gain` and lifts it, which at
 * `HAND_BAND_H` leaves `(216 - 22) / (1.139 · 1.75)`. Raise `gain` or the band
 * and this can grow with it; the three move together.
 */
const HAND_CARD = card(150);
/** The opponent's hand, seen across the table. */
const BACK = card(62);

const BAND_PAD = 8;
/** A table row: one card tall plus its padding. */
const BAND_H = CARD.h + 2 * BAND_PAD;
const OPP_HAND_H = BACK.h + 2 * BAND_PAD;
/**
 * Your hand needs headroom the table rows do not, and it is drawn at this
 * height rather than scaled into it: `bow` turns the outermost cards about
 * 13.5°, and `swell` magnifies and lifts whichever one the cursor is under.
 * Room for the card that grew, not just the one at rest.
 */
const HAND_BAND_H = 216;
const HAND_DIP = 22;

/** The logical width a table row lays out in, whatever width it is drawn at. */
const BAND_W = 700;
const TABLE_PEEK = 34;
// The last card is uncovered. Leave room for its widest point during a turn.
const TURNING_CARD_WIDTH = Math.hypot(CARD.w, CARD.h);
/**
 * How much of a covered card stays showing once the hand is fanning. It is the
 * floor `overflowMode: 'overlap'` will not shorten the step past, so it is also
 * the point at which the hand stops fanning and starts scrolling: past it the
 * row reports overflow and the wrapper has something to scroll.
 */
const HAND_PEEK = 26;

/** The initial deal, far to near. The kinds filter which cards are dealt to
 *  each band. Cards left over stay in the deck. */
const DEAL: Array<[NodeId, number, CardKind[] | 'any']> = [
  [OPP_FIELD, 3, ['unit', 'artifact']],
  [OPP_LAND, 4, ['land']],
  [YOUR_FIELD, 2, ['unit', 'artifact', 'enchantment']],
  [YOUR_LAND, 5, ['land']],
  [YOUR_HAND, 7, 'any'],
];

/** The opening hand is stacked on purpose: one of each kind, so every card
 *  type in the set is one drag away without having to draw for it. */
const HAND_WANTS: CardKind[] = ['land', 'unit', 'aura', 'artifact', 'spell', 'enchantment', 'unit'];

const POOL = cardPool();

/** The deal: take from the pool in order, honoring each band's want. */
function deal(): { hands: Map<NodeId, PoolCard[]>; library: PoolCard[] } {
  const hands = new Map<NodeId, PoolCard[]>();
  const dealt = new Set<number>();
  let next = 0;
  for (const [band, n, want] of DEAL) {
    const taken: PoolCard[] = [];
    if (band === YOUR_HAND) {
      // Scan the rest of the pool for one of each wanted kind rather than
      // taking in order, so a stacked hand does not eat the library.
      for (const kind of HAND_WANTS) {
        for (let i = next; i < POOL.length; i++) {
          if (dealt.has(i) || POOL[i]!.kind !== kind) continue;
          dealt.add(i);
          taken.push(POOL[i]!);
          break;
        }
      }
      hands.set(band, taken);
      continue;
    }
    while (taken.length < n && next < POOL.length) {
      const index = next++;
      const card = POOL[index]!;
      // A hand may hold an aura; a band may not, because an aura is played
      // onto a unit rather than into a row.
      if (want !== 'any' && !want.includes(card.kind)) continue;
      dealt.add(index);
      taken.push(card);
    }
    hands.set(band, taken);
  }
  return { hands, library: POOL.filter((_, index) => !dealt.has(index)) };
}

const DEALT_HANDS = deal();

/** A tab inherits its host's band; a card sitting in a band uses it directly. */
function owningBand(parentId: NodeId | null | undefined, parentOf: Game['parentOf']) {
  if (parentId == null || YOURS.includes(parentId)) return parentId;
  const hostBand = parentOf(parentId);
  return hostBand !== undefined && YOURS.includes(hostBand) ? hostBand : parentId;
}

function ownedCard(id: NodeId, parentOf: Game['parentOf']): boolean {
  const band = owningBand(parentOf(id), parentOf);
  return band != null && YOURS.includes(band);
}

function canPlay(store: Store, id: NodeId, { affordable, parentOf }: Game): boolean {
  return (
    owningBand(parentOf(id), parentOf) !== YOUR_HAND ||
    affordable(Number(store.truth.getNode(id)?.meta?.cost ?? 0))
  );
}

/** An aura is the only thing a unit will take, and only on your side. */
function unitAccepts(store: Store, hostId: NodeId, game: Game) {
  return ({ sourceId }: { sourceId: NodeId }) =>
    sourceId !== hostId &&
    ownedCard(hostId, game.parentOf) &&
    game.parentOf(hostId) !== YOUR_HAND &&
    ownedCard(sourceId, game.parentOf) &&
    store.truth.getNode(sourceId)?.meta?.cardKind === 'aura' &&
    canPlay(store, sourceId, game);
}

/** One card node, however it reached the table — dealt at setup or drawn. */
function cardNode(id: NodeId, parentId: NodeId, card: PoolCard) {
  return createNode({
    kind: 'card',
    focus: true,
    id,
    parentId,
    // A unit holds its own auras. That makes the card a container, so a drop
    // resolves against the creature itself rather than the row it is standing
    // in — the same `canAccept` path a zone uses.
    ...(card.kind === 'unit'
      ? {
          container: {
            strategyId: 'aura-strip',
            config: {
              axis: 'x',
              gap: 2,
              padding: 2,
              justify: 'start',
              crossAlign: 'end',
              fill: false,
              resizable: false,
              overflowMode: 'overlap',
              peek: 8,
              reorder: true,
              touchScroll: 'hold',
            },
          },
        }
      : {}),
    meta: {
      title: card.name,
      cardKind: card.kind,
      land: card.land,
      mana: card.mana,
      power: card.power,
      cost: card.cost,
      type: card.type,
      text: card.text,
      rarity: card.rarity,
      expansion: card.expansion,
      foil: card.foil,
      hue: card.hue,
    },
    hints: {
      preferredSize: { ...(parentId === YOUR_HAND ? HAND_CARD : CARD) },
      aspect: CARD_RATIO,
    },
  });
}

/** An empty pool, one entry per type, so a readout never has to guess a zero. */
const emptyMana = (): Record<Mana, number> =>
  Object.fromEntries(MANA_TYPES.map((m) => [m, 0])) as Record<Mana, number>;

const manaTotal = (pool: Record<Mana, number>): number =>
  MANA_TYPES.reduce((sum, m) => sum + pool[m], 0);

/** A band of the table, wide enough for a row of cards and no taller. */
const bandConfig = (extra: Record<string, unknown> = {}) => ({
  axis: 'x',
  gap: 10,
  padding: BAND_PAD,
  justify: 'center',
  // A card that declares a turn takes the box the turn needs rather than the
  // band's full height, and sits centered in the slack the rest of the time.
  crossAlign: 'center',
  resizable: false,
  overflowMode: 'overlap',
  peek: TABLE_PEEK,
  // A card drags by its whole face.
  reorder: true,
  touchScroll: 'hold',
  ...extra,
});

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: TABLE,
      container: { strategyId: 'strip', config: { axis: 'x', gap: 12, resizable: false } },
    }),
  );
  s.registerNode(
    createNode({
      kind: 'zone',
      id: MAIN,
      parentId: TABLE,
      container: { strategyId: 'strip', config: { axis: 'y', gap: 6, resizable: false } },
      placement: { share: 1 },
    }),
  );
  s.showNode(MAIN);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: RAIL,
      parentId: TABLE,
      container: { strategyId: 'strip', config: { axis: 'y', gap: 8, resizable: false } },
      placement: { size: { w: 96 } },
    }),
  );
  s.showNode(RAIL);

  // The table is everything the camera sees. The hand is not on the table —
  // it sits at the near edge, unprojected, which is where a player holds it.
  s.registerNode(
    createNode({
      kind: 'zone',
      id: TABLEAU,
      parentId: MAIN,
      container: {
        strategyId: 'tableau',
        config: { axis: 'y', gap: 7, padding: 4, resizable: false },
      },
      placement: { share: 1 },
    }),
  );
  s.showNode(TABLEAU);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: YOUR_HAND,
      parentId: MAIN,
      container: {
        strategyId: 'hand',
        config: bandConfig({ peek: HAND_PEEK, crossAlign: 'end' }),
      },
      meta: { title: 'Your hand' },
      placement: { size: { h: HAND_BAND_H + HAND_DIP } },
    }),
  );
  s.showNode(YOUR_HAND);

  // Far to near on one surface, every row the same height so no card is
  // drawn to a different shape than any other.
  const bands: Array<[NodeId, string, Record<string, unknown>, number]> = [
    // The far hand is face-down backs, which nothing drags.
    [OPP_HAND, "Opponent's hand", bandConfig({ peek: 26, reorder: false }), OPP_HAND_H],
    [OPP_LAND, "Opponent's lands", bandConfig({ reorder: false }), BAND_H],
    [OPP_FIELD, "Opponent's units", bandConfig({ reorder: false }), BAND_H],
    [YOUR_FIELD, 'Your units', bandConfig(), BAND_H],
    [YOUR_LAND, 'Your lands', bandConfig(), BAND_H],
  ];
  for (const [id, title, config, h] of bands) {
    s.registerNode(
      createNode({
        kind: 'zone',
        id,
        parentId: TABLEAU,
        container: { strategyId: 'strip', config },
        ...(YOURS.includes(id) ? {} : { lock: { arrange: true } }),
        meta: { title },
        placement: { size: { h } },
      }),
    );
    s.showNode(id);
  }

  const { hands, library } = DEALT_HANDS;

  s.registerNode(
    createNode({
      kind: 'mana',
      id: asNodeId('mana'),
      parentId: RAIL,
      placement: { size: { h: 132 } },
    }),
  );
  s.showNode(asNodeId('mana'));
  s.registerNode(
    createNode({
      kind: 'draw',
      id: asNodeId('draw'),
      parentId: RAIL,
      placement: { size: { h: 44 } },
    }),
  );
  s.showNode(asNodeId('draw'));

  for (const [id, label, count] of [
    ['library', 'Library', library.length],
    ['graveyard', 'Graveyard', 0],
    ['exile', 'Exile', 0],
  ] as const) {
    const nid = asNodeId(id);
    s.registerNode(
      createNode({
        kind: 'pile',
        id: nid,
        parentId: RAIL,
        meta: { title: label, count },
        placement: { size: { h: 72 } },
      }),
    );
    s.showNode(nid);
  }

  for (const [band, cards] of hands) {
    // Positional ids rather than the pool's own, so a band's third card is
    // addressable whatever the pool deals into it.
    for (const [i, card] of cards.entries()) {
      const nid = asNodeId(`${band}-${i}`);
      s.registerNode(cardNode(nid, band, card));
      s.showNode(nid);
    }
  }
  // The far player's hand is a count, not a list: seven backs.
  for (let i = 0; i < 7; i++) {
    const nid = asNodeId(`ob${i + 1}`);
    s.registerNode(
      createNode({
        kind: 'back',
        id: nid,
        parentId: OPP_HAND,
        hints: { preferredSize: { ...BACK }, aspect: CARD_RATIO },
      }),
    );
    s.showNode(nid);
  }
  return s;
}

/**
 * The worked example the library deliberately does not ship: `channels` carries
 * numbers, and what they mean is the host's business.
 *
 * Only `angle` becomes a transform. `tilt` and `swell` already moved the rects
 * — that is the rule, rect when it changes where a child is or how big it is —
 * so translating or scaling here would apply their deformation twice. What is
 * left is what a rect cannot say: the card's tangential rotation in the fan,
 * its keystone for a host that wants a true trapezoid, and how far the cursor
 * has singled it out.
 */
function cardStyle(channels: Record<string, number> | undefined): CSSProperties {
  const style: CSSProperties & Record<string, string | number> = {};
  // Only the fan's own angle. A tapped card's quarter is `hints.turn`, which
  // the strategy reserved a box for and the Container rotates the wrapper by,
  // so the two rotations compose without this having to add them.
  const angle = channels?.angle ?? 0;
  if (angle !== 0) style.transform = `rotate(${angle}deg)`;
  if (!channels) return style;
  // `scale` is not forwarded: the card sizes everything it prints in `cqh`,
  // off its own box, so a box the projection shrank carries its printing down
  // with it and nothing has to be told twice.
  if (channels.focus) style['--xb-focus'] = channels.focus;
  return style;
}

/** Tapped past the halfway point of its turn, for the styling that should flip
 *  once rather than ease — the desaturation, and the test hook. */
function isTapped(turn: number | undefined): boolean {
  return (turn ?? 0) >= 45;
}

/**
 * The picture. A sky wash and a ground line in the card's own hue, and over
 * them the motif its name earned — a colander on a Colander, rooftops on
 * Mumbai — drawn from the shared vocabulary in `board-art`.
 */
function CardArt({ meta, land }: { meta: Record<string, unknown>; land: boolean }) {
  const motif = motifFor(String(meta.title ?? ''), String(meta.type ?? ''), land);
  return (
    // A motif is drawn in a 100-wide box but the art window is landscape, so
    // the viewBox is widened around it and sliced rather than fitted: `meet`
    // on a square box letterboxes, and the bands either side of the scene are
    // the window's own background showing through. `slice` fills, the scene
    // spans the full width, and only surplus sky is ever cropped.
    <svg className="xb-art" viewBox="-30 0 160 100" preserveAspectRatio="xMidYMax slice">
      <title>{String(meta.title ?? '')}</title>
      <rect className="xb-art__sky" x="-30" y="0" width="160" height="100" />
      <path
        className="xb-art__ground"
        d="M-30 78 Q 6 70 32 76 Q 58 82 88 74 Q 110 70 130 75 L130 100 L-30 100 Z"
      />
      {motif && (
        <g transform={`translate(0 ${motifGroundOffset(motif)})`}>
          {motif.ink.map((d) => (
            <path key={d} className="xb-art__ink" d={d} />
          ))}
          {motif.cut?.map((d) => (
            <path key={d} className="xb-art__cut" d={d} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** The size a short name is set at, and the count that fits one line at it. */
const NAME_CQH = 7.6;
/* Measured: 19 average characters fill the line, so 17 is the margin a name
   of wide letters needs — the count cannot know an M from an i. */
const NAME_FITS = 17;
/** Half height. A name still too long at this wraps instead of shrinking on. */
const NAME_FLOOR = NAME_CQH / 2;

/**
 * How large to set a name, and whether it takes two lines.
 *
 * A character count rather than a measurement: the title's box and its type
 * size are both proportions of the same card, so whether a name fits does not
 * change with the size the card is drawn at, and nothing has to be measured on
 * a box that resizes under the cursor every frame.
 */
function nameFit(title: string): { nameSize: number; wrapped: boolean } {
  const ideal = (NAME_CQH * NAME_FITS) / Math.max(title.length, 1);
  const nameSize = Math.min(NAME_CQH, ideal);
  // Shrinking has run out before the name has: two lines at the floor.
  if (nameSize >= NAME_FLOOR) return { nameSize, wrapped: false };
  return { nameSize: NAME_FLOOR, wrapped: true };
}

/**
 * The set's mark on the type line. A glyph where a font draws one, a filled
 * path where none does; either way it takes `currentColor`, which the rarity
 * sets — so a mythic's mark is orange the way a printed one is. An emoji
 * ignores that and stays its own colors, which is the point of the few that
 * are emoji.
 */
function SetSymbol({ id }: { id: string }) {
  const set = EXPANSIONS.find((e) => e.id === id) ?? EXPANSIONS[0];
  if (!set) return null;
  return (
    <span className="xb-card__set" title={set.label}>
      {set.marks ? (
        <svg className="xb-card__set-mark" viewBox="0 0 100 100" role="img">
          <title>{set.label}</title>
          {set.marks.map((m) => (
            <path key={m.d} d={m.d} fill={m.fill ?? 'currentColor'} />
          ))}
          {set.letters?.map((l) => (
            <text
              key={l.s}
              x={l.x}
              y={l.y}
              fontSize={l.size}
              fill={l.fill ?? 'currentColor'}
              fontWeight="700"
              textAnchor="middle"
              fontFamily="Helvetica, Arial, sans-serif"
            >
              {l.s}
            </text>
          ))}
        </svg>
      ) : (
        set.glyph
      )}
    </span>
  );
}

/** The printed face, with no drag handle and no store behind it, so the table
 *  and the lightbox draw exactly the same card. */
function CardPrint({ meta, mana }: { meta: Record<string, unknown>; mana: Mana }) {
  const land = meta.land === true;
  const cost = Number(meta.cost ?? 0);
  const title = String(meta.title ?? '');
  const text = String(meta.text ?? '');
  const { nameSize, wrapped } = nameFit(title);
  return (
    <>
      <span className="xb-card__title">
        <span className="xb-card__cost">
          {cost > 0 ? (
            <span className="xb-card__pips" title={`Pay ${cost} mana of any type`}>
              {String(cost)}
            </span>
          ) : null}
          <span className={`xb-card__mana xb-card__mana--${mana}`} title={MANA[mana].label}>
            {MANA[mana].glyph}
          </span>
        </span>
        <span
          className={`xb-card__name${wrapped ? ' xb-card__name--wrapped' : ''}`}
          style={{ '--xb-name-size': `${nameSize}cqh` } as CSSProperties}
        >
          {title}
        </span>
      </span>
      <span className={`xb-card__art${land ? ' xb-card__art--land' : ''}`} aria-hidden="true">
        <CardArt meta={meta} land={land} />
      </span>
      <span className="xb-card__type">
        <span className="xb-card__type-label">{String(meta.type ?? (land ? 'Land' : 'Unit'))}</span>
        <SetSymbol id={String(meta.expansion ?? '')} />
      </span>
      <span className="xb-card__rules">
        {land ? text.replace(/^Turn for one\./, 'Turn for one in Your lands.') : text}
      </span>
      {meta.power ? <span className="xb-card__power">{String(meta.power)}</span> : null}
    </>
  );
}

/** The classes a card wears, which the lightbox copies so the big one is the
 *  same card and not a second design. */
function cardClass(meta: Record<string, unknown>, mana: Mana, extra: string[] = []): string {
  return [
    'xb-card',
    `xb-card--${String(meta.rarity ?? 'common')}`,
    meta.land === true ? 'xb-card--land' : '',
    meta.foil === true ? 'xb-card--foil' : '',
    `xb-card--${mana}`,
    ...extra,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Keep the tabs and their scroll position while the card offers an aura-only drop target. */
function AuraSlot({ nodeId, frame }: { nodeId: NodeId; frame: RefObject<HTMLDivElement | null> }) {
  const store = useStore();
  const drag = useDragState();
  const children = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => store.getNode(nodeId)?.container?.childOrder.join(',') ?? '',
  );
  const ids = useMemo(() => (children ? (children.split(',') as NodeId[]) : []), [children]);
  const game = useGame();
  const accepts = unitAccepts(store, nodeId, game);
  const enabled = drag !== null && drag !== undefined && accepts({ sourceId: drag.draggingId });
  const row = useRef<HTMLSpanElement>(null);
  const source = drag?.draggingId;
  const sourceIndex = source === undefined ? -1 : ids.indexOf(source);

  const getInsertionIndex = useCallback(
    (point: { x: number; y: number }) => {
      const tabs = row.current;
      const card = frame.current;
      if (!tabs || !card) return;
      const cardFrame = elementFrame(card);
      const { x } = cardFrame.within(onScreen(point));
      // The trailing edge can always append, even when the last tab is scrolled out.
      if (tabs.scrollWidth > tabs.clientWidth && x >= tabs.offsetLeft + tabs.clientWidth - 4) {
        return ids.length - Number(sourceIndex !== -1);
      }
      let seam = 0;
      for (let i = 0; i < ids.length; i++) {
        if (i === sourceIndex) continue;
        const tab = tabs.children[i];
        if (!tab) break;
        const r = tab.getBoundingClientRect();
        const middle = cardFrame.within(
          onScreen({ x: r.x + r.width / 2, y: r.y + r.height / 2 }),
        ).x;
        if (x < middle) break;
        seam++;
      }
      return seam;
    },
    [frame, ids.length, sourceIndex],
  );
  useDropTarget(nodeId, frame, { enabled, acceptPolicy: accepts, getInsertionIndex });

  const hover = drag?.hover;
  const previewIndex = hover?.targetId === nodeId && hover.accepted ? hover.insertIndex : undefined;
  const seam =
    previewIndex === undefined
      ? undefined
      : previewIndex + Number(sourceIndex !== -1 && sourceIndex <= previewIndex);
  return (
    <>
      {enabled && <span className="xb-card__auras--live" aria-hidden="true" />}
      <span
        ref={row}
        className="xb-card__auras xb-card__auras--resting"
        style={{ '--xb-aura-intervals': Math.max(1, ids.length - 1) } as CSSProperties}
      >
        {ids.map((id) => (
          <AuraTab key={id} nodeId={id} dragSource={ownedCard(id, game.parentOf)} />
        ))}
        {seam !== undefined && (
          <span
            className="xb-aura-preview"
            data-node={source}
            data-preview-source="true"
            aria-hidden="true"
            style={
              { '--xb-aura-seam': Math.min(seam, Math.max(0, ids.length - 1)) } as CSSProperties
            }
          />
        )}
      </span>
    </>
  );
}

/** A card riding on another card is an aura; anywhere else it is a card. The
 *  question is the parent's kind, not the id's shape. */
function CardOrAura({ nodeId }: { nodeId: NodeId }) {
  const store = useStore();
  const onCard = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => {
      const parent = store.getNode(nodeId)?.membership?.parentId;
      return parent !== undefined && store.getNode(parent)?.kind === 'card';
    },
  );
  return onCard ? <AuraTab nodeId={nodeId} /> : <CardFace nodeId={nodeId} />;
}

function useContextInspection(id: NodeId) {
  const { zoom } = useGame();
  const touch = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      touch.current = event.pointerType === 'touch';
    },
    onKeyDown: () => {
      touch.current = false;
    },
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      const type = (event.nativeEvent as Partial<globalThis.PointerEvent>).pointerType;
      if (type === 'touch' || touch.current) return;
      zoom({ id, opener: event.currentTarget });
    },
  };
}

/** An aura attached to a unit: a tab down the host's edge, carrying its type
 *  and enough of its name to tell two apart. */
function AuraTab({ nodeId, dragSource = false }: { nodeId: NodeId; dragSource?: boolean }) {
  const store = useStore();
  const node = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => store.getNode(nodeId),
  );
  const { zoom } = useGame();
  const contextInspection = useContextInspection(nodeId);
  if (!node) return null;
  const meta = (node.meta ?? {}) as Record<string, unknown>;
  const mana = (meta.mana ?? 'peat') as Mana;
  const tab = (
    <button
      type="button"
      className={`xb-aura xb-aura--${mana}`}
      data-testid={`xb-aura-${nodeId}`}
      title={String(meta.title ?? '')}
      aria-label={String(meta.title ?? 'Aura')}
      onClick={(e) => zoom({ id: nodeId, opener: e.currentTarget })}
      {...contextInspection}
    >
      {MANA[mana].glyph}
    </button>
  );
  return dragSource ? (
    <DragHandle nodeId={nodeId} className="xb-aura-drag" touchScroll="hold">
      {tab}
    </DragHandle>
  ) : (
    <div className="xb-aura-drag">{tab}</div>
  );
}

function CardFace({ nodeId }: { nodeId: NodeId }) {
  const store = useStore();
  const node = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => store.getNode(nodeId),
  );
  const channels = useChannelsForSelf(nodeId);
  const { turn, zoom } = useGame();
  const contextInspection = useContextInspection(nodeId);
  const frame = useRef<HTMLDivElement>(null);
  if (!node) return null;
  const meta = (node.meta ?? {}) as Record<string, unknown>;
  const tapped = isTapped(node.hints?.turn);
  const mana = (meta.mana ?? 'peat') as Mana;
  const className = cardClass(meta, mana, [
    tapped ? 'xb-card--tapped' : '',
    channels?.focus ? 'xb-card--focus' : '',
  ]);

  return (
    <div className="xb-card-drag">
      <div ref={frame} className="xb-card-frame" style={cardStyle(channels)}>
        <button
          type="button"
          className={className}
          style={{ '--xb-hue': String(meta.hue ?? 200) } as CSSProperties}
          data-testid={`xb-card-${nodeId}`}
          aria-pressed={tapped}
          data-tapped={tapped ? 'true' : undefined}
          data-kind={String(meta.cardKind ?? 'unit')}
          data-mana={mana}
          onClick={() => turn(nodeId)}
          {...contextInspection}
        >
          <CardPrint meta={meta} mana={mana} />
        </button>
        <button
          type="button"
          className="xb-card__inspect"
          aria-label={`Inspect ${String(meta.title ?? 'card')}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(e) => zoom({ id: nodeId, opener: e.currentTarget })}
        >
          <span aria-hidden="true">⌕</span>
        </button>
        {node.container ? <AuraSlot nodeId={nodeId} frame={frame} /> : null}
      </div>
    </div>
  );
}

function Band({ id }: { id: NodeId }) {
  const drag = useDragState();
  const store = useStore();
  const game = useGame();
  const children = useChildren(id);
  const isTarget = drag?.hover?.targetId === id;
  const accepted = isTarget && drag?.hover?.accepted === true;
  const arrival = accepted && !children.some((node) => node.id === drag.draggingId);
  const count =
    children.filter((node) => node.lifecycle.state === 'visible').length + Number(arrival);
  // YourHand paints and highlights its own drop surface. This band only reserves its space.
  if (id === YOUR_HAND) return <div data-testid={`xb-band-${id}`} />;
  // Contain the band's own logical height, and widen crowded table rows
  // enough that each card still has a visible, reachable portion.
  const viewport =
    id === OPP_HAND
      ? { w: BAND_W, h: OPP_HAND_H }
      : {
          w: Math.max(BAND_W, 2 * BAND_PAD + TURNING_CARD_WIDTH + (count - 1) * TABLE_PEEK),
          h: BAND_H,
        };
  const className = [
    'xb-band',
    id === OPP_HAND ? 'xb-band--hand' : 'xb-band--field',
    isTarget && accepted ? 'xb-band--accept' : '',
    isTarget && !accepted ? 'xb-band--reject' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className} data-testid={`xb-band-${id}`}>
      <Container
        parentId={id}
        chrome={CHROME}
        viewport={viewport}
        fit="contain"
        settleMs={0}
        acceptPolicy={({ sourceId }) =>
          YOURS.includes(id) &&
          ownedCard(sourceId, game.parentOf) &&
          store.truth.getNode(sourceId)?.meta?.cardKind !== 'aura' &&
          canPlay(store, sourceId, game)
        }
      />
    </div>
  );
}

/**
 * Your hand is the one band that scrolls. Every other band is `fit="contain"`:
 * a fixed logical box scaled into the row the projection left it, so a card is
 * the same shape wherever it sits. The hand cannot be, because `swell` parts
 * the run around the cursor and a fitted frame would crop what it pushed out —
 * and a frame cannot both scroll on one axis and spill on the other, since an
 * `overflow-y: visible` beside an `overflow-x: auto` computes to `auto`.
 *
 * So it lays out at natural size in the width it is actually drawn at, and the
 * wrapper scrolls. `overflowMode: 'overlap'` still fans the cards first: the
 * step shortens to `peek` before anything is reported as overflow, so the
 * scrollbar appears only once fanning has run out of room.
 */
function YourHand() {
  const drag = useDragState();
  const verdict =
    drag?.hover?.targetId === YOUR_HAND
      ? drag.hover.accepted
        ? ' xb-band--accept'
        : ' xb-band--reject'
      : '';
  const store = useStore();
  const { parentOf } = useGame();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const accepts = useCallback(
    ({ sourceId }: { sourceId: NodeId }) => ownedCard(sourceId, parentOf),
    [parentOf],
  );

  // The surface's own width is what the board gave it, and does not move with
  // its content — unlike the Container's box, which grows to
  // `viewport + overflow` and would feed its own growth back in.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) setWidth(Math.round(box.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="xb-hand-surface" ref={scrollRef} data-testid="xb-hand-surface">
      <div
        className={`xb-hand-dock${verdict}`}
        data-testid="xb-hand-dock"
        style={
          {
            '--xb-hand-dip': `${HAND_DIP}px`,
            '--xb-hand-dock-h': `${HAND_BAND_H}px`,
          } as CSSProperties
        }
      >
        {width !== null && (
          <Container
            parentId={YOUR_HAND}
            chrome={CHROME}
            viewport={{ w: width, h: HAND_BAND_H }}
            // A magnified card stands well above the dock, and stays up while
            // the pointer is anywhere on its face.
            pointer="panes"
            scrollRef={scrollRef}
            // Only the fan's width is something to scroll. `warp` reports what
            // its passes deformed past the container, and the cross-axis half
            // of that is the magnified card rising — which the box would
            // otherwise answer with a top margin that shoves the whole hand
            // down and a height that hangs it below the surface's one clipping
            // edge. Height and top margin are pinned; the width still grows.
            style={{ height: '100%', marginTop: 0 }}
            // The hand re-lays out on every pointermove. A settle transition
            // animates toward each new position and never arrives, which reads
            // as jitter; the swell is already continuous, so it needs no easing.
            settleMs={0}
            acceptPolicy={accepts}
          />
        )}
      </div>
    </div>
  );
}

/**
 * A card belongs in a band, never in the scaffolding that arranges the bands.
 * Without this the tableau, the column and the pile rail all accept by default,
 * so a card could be dropped into the gap between two bands or onto the rail
 * and would sit there as a sibling of the piles.
 */
const REFUSE = () => false;

/**
 * The game state the library deliberately knows nothing about: what mana you
 * have out, and what is left in the library. Everything windease cares about —
 * where a card is, which way round it is — lives in the store; this is the
 * consumer's own business, held beside it.
 */
interface Game {
  pool: Record<Mana, number>;
  /** Turn a card a quarter. An eligible land contributes mana once. */
  turn: (id: NodeId) => void;
  /** Spends `cost` from the pool, cheapest types first. False when short. */
  spend: (cost: number) => boolean;
  affordable: (cost: number) => boolean;
  /** Source ownership before any tentative drop writes. */
  parentOf: (id: NodeId) => NodeId | undefined;
  draw: () => void;
  library: number;
  /** The card held open in the lightbox, and how to open one. */
  zoomed: { id: NodeId; opener: HTMLElement } | null;
  zoom: (card: Game['zoomed']) => void;
}

const GameContext = createContext<Game | null>(null);
const useGame = (): Game => {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame outside the board');
  return game;
};

function useGameState(store: Store): Game {
  const [pool, setPool] = useState(emptyMana);
  const currentPool = useRef(pool);
  const credited = useRef(new Map<NodeId, Mana>());
  const spentTaps = useRef(new Set<NodeId>());
  const requestedTurns = useRef(new Map<NodeId, boolean>());
  const [zoomed, zoom] = useState<Game['zoomed']>(null);
  const [library, setLibrary] = useState(DEALT_HANDS.library.length);
  const drawn = useRef(0);
  // A drop policy runs after the tentative move. Only delivered store events
  // update the committed source band that payment and ownership depend on.
  const parents = useMemo(
    () => new Map([...store.truth.nodes].map(([id, node]) => [id, node.membership?.parentId])),
    [store],
  );
  const parentOf = useCallback((id: NodeId) => parents.get(id), [parents]);

  const publishPool = useCallback((next: Record<Mana, number>) => {
    currentPool.current = next;
    setPool(next);
  }, []);

  const debitLand = useCallback(
    (id: NodeId) => {
      const mana = credited.current.get(id);
      if (mana === undefined) return;
      credited.current.delete(id);
      const pool = currentPool.current;
      publishPool({ ...pool, [mana]: Math.max(0, pool[mana] - 1) });
    },
    [publishPool],
  );

  const creditLand = useCallback(
    (id: NodeId) => {
      const card = store.truth.getNode(id);
      if (
        card?.meta?.land !== true ||
        card.membership?.parentId !== YOUR_LAND ||
        !(requestedTurns.current.get(id) ?? isTapped(card.hints?.turn)) ||
        credited.current.has(id) ||
        spentTaps.current.has(id)
      ) {
        return;
      }
      const mana = (card.meta.mana ?? 'peat') as Mana;
      credited.current.set(id, mana);
      const pool = currentPool.current;
      publishPool({ ...pool, [mana]: pool[mana] + 1 });
    },
    [store, publishPool],
  );

  const turn = useCallback(
    (id: NodeId) => {
      const card = store.truth.getNode(id);
      if (!card) return;
      const tapping = !(requestedTurns.current.get(id) ?? isTapped(card.hints?.turn));
      requestedTurns.current.set(id, tapping);
      if (tapping) {
        creditLand(id);
      } else {
        spentTaps.current.delete(id);
        debitLand(id);
      }
      store.turnTo(id, tapping ? 90 : 0, { ms: 220 });
    },
    [store, creditLand, debitLand],
  );

  useEffect(() => {
    const offRegister = store.events.on('node.registered', ({ id }) => {
      parents.set(id, store.truth.getNode(id)?.membership?.parentId);
    });
    const offMove = store.events.on('node.moved', ({ id, fromParentId, toParentId }) => {
      parents.set(id, toParentId ?? undefined);
      if (fromParentId === YOUR_LAND && toParentId !== YOUR_LAND) debitLand(id);
      if (fromParentId !== YOUR_LAND && toParentId === YOUR_LAND) creditLand(id);
    });
    const offRemove = store.events.on('node.unregistered', ({ id }) => {
      parents.delete(id);
      requestedTurns.current.delete(id);
      spentTaps.current.delete(id);
      debitLand(id);
    });
    return () => {
      offRegister();
      offMove();
      offRemove();
    };
  }, [store, parents, creditLand, debitLand]);

  const affordable = useCallback((cost: number) => manaTotal(currentPool.current) >= cost, []);
  const spend = useCallback(
    (cost: number) => {
      if (!affordable(cost)) return false;
      const next = { ...currentPool.current };
      let left = cost;
      for (const m of MANA_TYPES) {
        const take = Math.min(left, next[m]);
        next[m] -= take;
        left -= take;
        let remainingCredits = take;
        for (const [id, mana] of credited.current) {
          if (remainingCredits === 0) break;
          if (mana !== m) continue;
          credited.current.delete(id);
          spentTaps.current.add(id);
          remainingCredits -= 1;
        }
      }
      publishPool(next);
      return true;
    },
    [affordable, publishPool],
  );

  const draw = useCallback(() => {
    const card = DEALT_HANDS.library[drawn.current];
    if (!card) return;
    drawn.current += 1;
    setLibrary((n) => Math.max(0, n - 1));
    const nid = asNodeId(`drawn-${drawn.current}`);
    store.registerNode(cardNode(nid, YOUR_HAND, card));
    store.showNode(nid);
  }, [store]);

  return { pool, turn, spend, affordable, parentOf, draw, library, zoomed, zoom };
}

const CHROME: ChromeMap = {
  zone: ({ node }) =>
    node.id === TABLEAU || node.id === MAIN || node.id === RAIL ? (
      <div className="xb-nest">
        <Container parentId={node.id} chrome={CHROME} acceptPolicy={REFUSE} />
      </div>
    ) : (
      <Band id={node.id} />
    ),
  card: ({ node }) => <CardOrAura nodeId={node.id} />,
  back: () => <div className="xb-card xb-card--back" aria-hidden="true" />,
  pile: ({ node }) => <Pile node={node} />,
  mana: () => <ManaPool />,
  draw: () => <DrawButton />,
};

function Pile({ node }: { node: { id: NodeId; meta?: Record<string, unknown> } }) {
  const game = useGame();
  const count = node.id === asNodeId('library') ? game.library : (node.meta?.count ?? 0);
  return (
    <div className="xb-pile" data-testid={`xb-pile-${node.id}`}>
      <span className="xb-pile__count">{String(count)}</span>
      <span>{String(node.meta?.title ?? node.id)}</span>
    </div>
  );
}

/** What you have out, by type. Turning a land pays into this; playing a card
 *  spends from it. */
function ManaPool() {
  const { pool } = useGame();
  return (
    <div className="xb-mana" data-testid="xb-mana">
      <span className="xb-mana__total" data-testid="xb-mana-total">
        {manaTotal(pool)}
      </span>
      <ul className="xb-mana__list">
        {MANA_TYPES.map((m) => (
          <li
            key={m}
            className={`xb-mana__pip xb-mana__pip--${m}${pool[m] ? '' : ' xb-mana__pip--empty'}`}
            title={MANA[m].label}
            data-testid={`xb-mana-${m}`}
          >
            <span className="xb-mana__glyph">{MANA[m].glyph}</span>
            <span className="xb-mana__n">{pool[m]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A card held up close. Right-clicking the table asks for this; Escape, or a
 *  click anywhere on the scrim, puts it down. */
function Lightbox() {
  const store = useStore();
  const { zoomed, zoom } = useGame();
  const node = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => (zoomed ? store.getNode(zoomed.id) : undefined),
  );

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const visible = zoomed !== null && node !== undefined;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!visible || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [visible]);

  if (!zoomed || !node) return null;
  const dismiss = () => {
    dialogRef.current?.close();
    zoomed.opener.focus({ preventScroll: true });
    zoom(null);
  };
  const meta = (node.meta ?? {}) as Record<string, unknown>;
  const mana = (meta.mana ?? 'peat') as Mana;
  return (
    <dialog
      ref={dialogRef}
      className="xb-lightbox"
      data-testid="xb-lightbox"
      aria-label={String(meta.title ?? 'Card details')}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <button
        type="button"
        className="xb-lightbox__scrim"
        aria-label="Close"
        onClick={dismiss}
        onContextMenu={(e) => {
          e.preventDefault();
          dismiss();
        }}
      />
      {/* The sized box is the wrapper, never the card: a card's frame is a
          percentage of its own width, and a percentage padding resolves
          against its containing block, so a card sized directly inside a wide
          parent takes that parent's width as its frame. Every card on this
          board fills a box sized to it, and the big one is no exception. */}
      <div className="xb-lightbox-frame">
        <div
          className={`${cardClass(meta, mana)} xb-card--zoomed`}
          style={{ '--xb-hue': String(meta.hue ?? 200) } as CSSProperties}
          data-kind={String(meta.cardKind ?? 'unit')}
          data-mana={mana}
          data-testid="xb-lightbox-card"
        >
          <CardPrint meta={meta} mana={mana} />
        </div>
      </div>
    </dialog>
  );
}

function DrawButton() {
  const { draw, library } = useGame();
  return (
    <button
      type="button"
      className="xb-draw"
      data-testid="xb-draw"
      onClick={draw}
      disabled={library === 0}
    >
      Draw
    </button>
  );
}

export const DuelBoard: Story = () => {
  const store = useMemo(() => makeStore(), []);
  // The library interpolates a turn; something has to give it frames. A host
  // with its own loop calls `store.tick(now)` from there instead.
  useEffect(() => driveWithRaf(store), [store]);
  const game = useGameState(store);

  // Playing a card is a move the library performs and the game pays for. The
  // cost is charged here, on the store's own event, rather than inside
  // `acceptPolicy` — that can run repeatedly as the drop offer changes.
  const { parentOf, spend } = game;
  useEffect(
    () =>
      store.events.on('node.moved', ({ id, fromParentId, toParentId }) => {
        if (
          owningBand(fromParentId, parentOf) !== YOUR_HAND ||
          owningBand(toParentId, parentOf) === YOUR_HAND
        )
          return;
        const cost = Number(store.truth.getNode(id)?.meta?.cost ?? 0);
        if (cost > 0) spend(cost);
      }),
    [store, parentOf, spend],
  );

  // An aura is a card in your hand and a tab on its host, so its size follows
  // it across. Nothing else changes: the store moved it, this only redresses it.
  useEffect(
    () =>
      store.events.on('node.moved', ({ id, toParentId }) => {
        if (store.getNode(id)?.meta?.cardKind !== 'aura') return;
        const onCard = store.getNode(toParentId)?.kind === 'card';
        store.setHints(id, {
          preferredSize: onCard ? { ...CHIP } : { ...HAND_CARD },
          aspect: onCard ? CHIP_ASPECT : CARD_RATIO,
        });
      }),
    [store],
  );

  return (
    <GameContext.Provider value={game}>
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <DragProvider>
            <GeometryProvider>
              <FocusProvider>
                <div className="xb-root" data-testid="xb-root">
                  <div className="xb-table">
                    <div className="xb-main">
                      <Container parentId={MAIN} chrome={CHROME} acceptPolicy={REFUSE} />
                      <YourHand />
                    </div>
                    <div className="xb-rail">
                      <Container parentId={RAIL} chrome={CHROME} acceptPolicy={REFUSE} />
                    </div>
                  </div>
                  <p className="xb-hint">
                    Drag lands and units from your hand onto your bands. To play an aura, drop it
                    onto one of your units. You can drag cards back into your hand. The far half of
                    the table refuses your cards. Click a card to turn it a quarter. The band makes
                    room for the turn, and the hand fans out under the pointer.
                  </p>
                  <Lightbox />
                </div>
              </FocusProvider>
            </GeometryProvider>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>
    </GameContext.Provider>
  );
};
