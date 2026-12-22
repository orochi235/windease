/** `bow`: a run bent onto a circle, as an `angle` channel. */

import { trace } from '../../trace.js';
import { mergeChannels } from './map-result.js';
import { atLeastZero } from './options.js';
import type { Pass } from './pass.js';

/** Total sweep, in radians, at `amount` 1. */
const FULL_SWEEP = Math.PI / 2;

/**
 * Bends a run onto a circle centered on the cross axis beyond the container,
 * and emits each child's tangential `angle`, in degrees.
 *
 * It touches no rect: a rotated child covers the same area centered on the
 * same point, so the rect stays truthful and the angle is decoration. That is
 * also why it needs no inverse — under `bow`, screen space *is* table space.
 *
 * `amount` is the fraction of a quarter turn the whole run sweeps; 0 or
 * unusable reads as no bend at all.
 *
 * @group Layout
 */
export function bow(amount = 0, axis: 'x' | 'y' = 'x'): Pass {
  return {
    name: 'bow',
    moves: false,
    configSpec: { bow: 'number', bowAxis: ['x', 'y'] },
    apply(result, args) {
      const bend = atLeastZero(args.options.bow, atLeastZero(amount, 0));
      const main = (args.options.bowAxis ?? axis) === 'y' ? 'y' : 'x';
      if (bend === 0 || result.placements.size < 2) {
        trace('layout', `bow: identity (${bend === 0 ? 'no bend' : 'run of under two'})`);
        return result;
      }
      const centers: number[] = [];
      for (const rect of result.placements.values()) {
        centers.push(main === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2);
      }
      const low = Math.min(...centers);
      const high = Math.max(...centers);
      const extent = high - low;
      if (extent <= 0) return result;
      const sweep = bend * FULL_SWEEP;
      const middle = (low + high) / 2;
      const emitted = new Map<string, Record<string, number>>();
      for (const [id, rect] of result.placements) {
        const center = main === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2;
        const t = (center - middle) / extent;
        emitted.set(id, { angle: (t * sweep * 180) / Math.PI });
      }
      trace(
        'layout',
        `bow: ${result.placements.size} rects over ${extent.toFixed(1)}px sweeping ${((sweep * 180) / Math.PI).toFixed(1)}° (radius ${(extent / sweep).toFixed(1)})`,
      );
      return { ...result, channels: mergeChannels(result.channels, emitted) };
    },
  };
}
