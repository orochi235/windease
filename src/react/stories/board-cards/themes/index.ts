import type { RuleLine } from '../card.js';
import { DAD_JOKES, DATING, DIVORCE } from './people.js';
import { COOKOUT, DAMP, DEPARTURES, MARGINALIA, PROVISIONS, UNDER_THE_SINK } from './things.js';

/**
 * A run of cards that are all about one thing, printed in one set.
 *
 * A themed card takes its name, type line and eligible rules text whole — the
 * joke is in the specific phrasing. When no rule fits the card's kind, use that
 * kind's general rule bank. `share` is the fraction of the pool the run takes.
 */
export interface Theme {
  id: string;
  share: number;
  expansion: string;
  names: string[];
  types: RuleLine[];
  lines: RuleLine[];
}

/** In this order: the plan deals runs in it, so reordering reshuffles the pool. */
export const THEMES: Theme[] = [
  DATING,
  DAD_JOKES,
  PROVISIONS,
  MARGINALIA,
  DAMP,
  COOKOUT,
  DEPARTURES,
  UNDER_THE_SINK,
  DIVORCE,
];
