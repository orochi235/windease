import { DAD_JOKES, DATING, DIVORCE } from './people.js';
import { COOKOUT, DAMP, DEPARTURES, MARGINALIA, PROVISIONS, UNDER_THE_SINK } from './things.js';

/**
 * A run of cards that are all about one thing, printed in one set.
 *
 * A themed card takes its name, type line and rules text whole rather than
 * from the generators — the joke is in the specific phrasing, and a name
 * assembled from parts lands on the wrong side of it about half the time.
 * `share` is the fraction of the pool it takes.
 */
export interface Theme {
  id: string;
  share: number;
  expansion: string;
  names: string[];
  types: string[];
  lines: string[];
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
