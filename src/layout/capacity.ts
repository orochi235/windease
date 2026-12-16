// src/layout/capacity.ts

import type { LayoutItem } from '../layout-types.js';
import { placementOf } from './placement-of.js';

/** A config count — `maxItems`, `cols`, `pages` — as a whole number of at
 *  least 1, or undefined when absent or not a finite number. */
export function readCount(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.floor(v)) : undefined;
}

export interface CapacitySelection {
  placed: LayoutItem[];
  unplaced: string[];
}

export function isPinned(item: LayoutItem): boolean {
  return typeof placementOf(item).pinned === 'number';
}

/**
 * Select which items survive when a container is over capacity.
 *
 * Rules:
 *  1. Pinned items (`placement.pinned` set to a number — a legacy boolean `true`
 *     does not count) win the capacity race and survive first, in
 *     childOrder.
 *  2. Unpinned items fill any remaining slots, also in childOrder.
 *  3. Pinning cannot expand capacity: once `capacity` survivors are chosen,
 *     later items overflow regardless of pin status.
 *  4. `placed` preserves original `items` order — selection decides who
 *     survives, not layout order.
 */
export function selectByCapacity(items: LayoutItem[], capacity: number): CapacitySelection {
  const keep = new Set<string>();
  for (const it of items) if (isPinned(it) && keep.size < capacity) keep.add(it.id);
  for (const it of items) if (!keep.has(it.id) && keep.size < capacity) keep.add(it.id);

  const placed: LayoutItem[] = [];
  const unplaced: string[] = [];
  for (const it of items) {
    if (keep.has(it.id)) placed.push(it);
    else unplaced.push(it.id);
  }
  return { placed, unplaced };
}
