import { type CardKind, MANA, type Mana, type PoolCard, rulesFor } from './card.js';
import { EXPANSIONS, UNMARKED_EXPANSION } from './expansions.js';
import {
  KIND_LABEL,
  KIND_WEIGHTS,
  kindOfNonLand,
  nameFor,
  pick,
  RARITIES,
  rng,
  textFor,
  typeLineFor,
} from './generators.js';
import { THEMES, type Theme } from './themes/index.js';

/**
 * Theme sets identify their runs. Generic nonlands use an unthemed set.
 * Lands can be printed in any set that needs them.
 */
const LAND_EXPANSIONS = EXPANSIONS.filter(({ id }) => id !== UNMARKED_EXPANSION.id).map(
  ({ id }) => id,
);
const DEAL_MANA = Object.keys(MANA) as Mana[];

/**
 * The share of the pool that stays a place. Held out of the theme split rather
 * than left to fall out of it: a themed card is never a land, so dealing the
 * runs first drove the land supply down with every run added, and a deck you
 * cannot pay for is not a pool.
 */
const LAND_SHARE = 0.31;

/** What a card is before it is generated: a place, a run, or neither. */
interface Slot {
  land: boolean;
  theme?: Theme;
}

/**
 * One slot per card, with each run's count fixed and then dealt out.
 *
 * Rolling a share per card would land within a couple of points of it and stay
 * there, because the pool is deterministic — the noise is baked into the seed
 * rather than averaging out over runs. Asking for 13% and shipping 10.9% is
 * not a rounding difference anybody can see, but it is one anybody can count.
 */
function themePlan(count: number, r: () => number): Slot[] {
  const runs: { slot: Slot; share: number }[] = [
    { slot: { land: true }, share: LAND_SHARE },
    ...THEMES.map((theme) => ({ slot: { land: false, theme }, share: theme.share })),
  ];
  const themedShare = runs.reduce((total, run) => total + run.share, 0);
  if (themedShare > 1 + Number.EPSILON)
    throw new RangeError('Land and theme shares exceed the card pool');
  runs.push({ slot: { land: false }, share: Math.max(0, 1 - themedShare) });
  const quotas = runs.map(({ slot, share }) => {
    const quota = count * share;
    const seats = Math.floor(quota);
    return { slot, seats, remainder: quota - seats };
  });
  const left = count - quotas.reduce((total, quota) => total + quota.seats, 0);
  // Assign remaining seats by largest remainder so an over-allocation cannot
  // discard later runs before shuffling.
  for (const quota of [...quotas].sort((a, b) => b.remainder - a.remainder).slice(0, left)) {
    quota.seats++;
  }
  const slots = quotas.flatMap(({ slot, seats }) => Array.from({ length: seats }, () => slot));
  // Fisher-Yates on the seeded stream, so the runs are spread through the pool
  // rather than sitting in a block at the front of it.
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const a = slots[i] as Slot;
    slots[i] = slots[j] as Slot;
    slots[j] = a;
  }
  return slots;
}

function namesByKind(theme: Theme): Map<CardKind, string[]> {
  const names = [...new Set(theme.names)];
  const landShare = KIND_WEIGHTS[0]![1];
  const weights = KIND_WEIGHTS.slice(1);
  if (names.length < weights.length) {
    throw new RangeError(`Theme '${theme.id}' needs a distinct name for each nonland kind`);
  }
  const remaining = names.length - weights.length;
  const quotas = weights.map(([kind, upper], index) => {
    const lower = KIND_WEIGHTS[index]![1];
    const quota = ((upper - lower) / (1 - landShare)) * remaining;
    const whole = Math.floor(quota);
    return { kind, seats: whole + 1, remainder: quota - whole };
  });
  const spare = names.length - quotas.reduce((allocated, quota) => allocated + quota.seats, 0);
  for (const quota of [...quotas].sort((a, b) => b.remainder - a.remainder).slice(0, spare)) {
    quota.seats++;
  }
  let from = 0;
  return new Map(
    quotas.map(({ kind, seats }) => {
      const share = names.slice(from, from + seats);
      from += seats;
      return [kind, share];
    }),
  );
}

/** `count` cards, the same ones every time for a given `seed`. */
export function cardPool(count = 320, seed = 20260921): PoolCard[] {
  const r = rng(seed);
  const redraw = rng(seed ^ 0x9e3779b9);
  const slots = themePlan(count, r);
  const themedNames = new Map(THEMES.map((theme) => [theme, namesByKind(theme)]));
  const reserved = new Set(
    THEMES.flatMap((theme) => theme.names.map((name) => `${theme.expansion}:${name}`)),
  );
  const themedExpansions = new Set(THEMES.map(({ expansion }) => expansion));
  const openExpansions = LAND_EXPANSIONS.filter((id) => !themedExpansions.has(id));
  if (openExpansions.length === 0) {
    if (!themedExpansions.has(UNMARKED_EXPANSION.id)) openExpansions.push(UNMARKED_EXPANSION.id);
    else if (slots.some(({ land, theme }) => !land && !theme))
      throw new RangeError('No unthemed expansion for ordinary nonlands');
  }
  const out: PoolCard[] = [];
  const printings = new Map<string, PoolCard>();
  for (let i = 0; i < count; i++) {
    // Dealt, not rolled, so every run's share is exactly its share of the pool
    // and the land supply is a share too rather than a leftover.
    const slot = slots[i] ?? { land: false };
    const theme = slot.theme;
    const kind = slot.land ? 'land' : kindOfNonLand(r);
    const rules = theme && rulesFor(theme.lines, kind);
    const land = kind === 'land';
    const rarity = land ? 'common' : pick(r, RARITIES);
    const p = 1 + Math.floor(r() * 6);
    const t = 1 + Math.floor(r() * 6);
    const card: PoolCard = {
      id: `c${i}`,
      kind,
      land,
      mana: pick(r, DEAL_MANA),
      name: theme ? pick(r, themedNames.get(theme)!.get(kind)!) : nameFor(r, kind),
      power: kind === 'unit' ? `${p}/${t}` : '',
      cost: land ? 0 : 1 + Math.floor(r() * 6),
      type: theme
        ? `${KIND_LABEL[kind]} — ${pick(r, rulesFor(theme.types, kind))}`
        : typeLineFor(r, kind),
      text: `${kind === 'aura' ? 'Attach to a unit you control. ' : ''}${rules?.length ? pick(r, rules) : textFor(r, kind)}`,
      rarity,
      expansion: theme ? theme.expansion : pick(r, land ? LAND_EXPANSIONS : openExpansions),
      foil: r() < 0.04,
      hue: Math.floor(r() * 360),
    };
    // Keep the seeded draw stream stable while reusing the first printing.
    const keyOf = (name: string) => `${card.expansion}:${name}`;
    if (!theme) {
      const compatible = (name: string) => {
        const key = keyOf(name);
        const first = printings.get(key);
        return !reserved.has(key) && (first === undefined || first.kind === kind);
      };
      for (let attempts = 0; attempts < 32 && !compatible(card.name); attempts++) {
        card.name = nameFor(redraw, kind);
      }
      if (!compatible(card.name)) {
        const name = card.name;
        let suffix = 2;
        do {
          card.name = `${name} ${suffix++}`;
        } while (!compatible(card.name));
      }
    }
    const key = keyOf(card.name);
    const first = printings.get(key);
    if (!first) printings.set(key, card);
    out.push(first ? { ...first, id: card.id, foil: card.foil } : card);
  }
  return out;
}
