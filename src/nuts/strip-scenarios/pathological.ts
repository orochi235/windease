import type { LayoutItem } from '../../layout-types.js';
import type { Scenario } from '../invariants.js';
import { DPR_125_LAPTOP, w } from './helpers.js';

const item = (id: string, rest: Omit<LayoutItem, 'id'> = {}): LayoutItem => ({ id, ...rest });

/**
 * Inputs no product would ship on purpose but that reach a strategy anyway —
 * a hidden host measuring 0×0, a corrupt persisted size, contradictory hints.
 */
export const PATHOLOGICAL: Scenario[] = [
  {
    id: 'zero-viewport-padded',
    source: 'a dock hidden with display:none, which ResizeObserver reports as 0×0',
    stress: 'padding larger than both axes of the container',
    container: { w: 0, h: 0 },
    items: [item('a'), item('b')],
    options: { axis: 'x', padding: 4, fill: true },
  },
  {
    id: 'gap-wider-than-container',
    source: 'a gap token in rem applied to a container measured in px',
    stress: 'two gaps alone exceed the container',
    container: { w: 300, h: 100 },
    items: [item('a'), item('b'), item('c')],
    options: { axis: 'x', gap: 400, fill: true },
  },
  {
    id: 'padding-wider-than-main',
    source: 'a 10px-wide collapsed rail keeping its 20px padding',
    stress: 'padding alone exceeds the main axis',
    container: { w: 10, h: 100 },
    items: [item('a'), item('b')],
    options: { axis: 'x', padding: 20, fill: true },
  },
  {
    id: 'min-above-max-unconstrained',
    source: 'a plugin panel declaring minSize 300 and maxSize 200',
    stress: 'contradictory hints on a pane with no stored size',
    container: { w: 1000, h: 100 },
    items: [
      item('plugin', { hints: { minSize: w(300), maxSize: w(200) } }),
      item('fixed', { placement: { size: { w: 100 } } }),
    ],
    options: { axis: 'x' },
  },
  {
    id: 'min-above-max-explicit',
    source: 'a plugin panel declaring minSize 300 and maxSize 200, with a stored size',
    stress: 'contradictory hints where the documented rule is that max wins',
    container: { w: 1000, h: 100 },
    items: [
      item('plugin', {
        placement: { size: { w: 250 } },
        hints: { minSize: w(300), maxSize: w(200) },
      }),
      item('rest'),
    ],
    options: { axis: 'x' },
  },
  {
    id: 'max-below-preferred',
    source: 'a sidebar asking for 400px under a 300px cap',
    stress: 'preferredSize above maxSize on the preferred-size path',
    // Narrow enough that an even split would leave the sidebar under its cap.
    container: { w: 500, h: 100 },
    items: [item('side', { hints: { preferredSize: w(400), maxSize: w(300) } }), item('main')],
    options: { axis: 'x', fill: true },
  },
  {
    id: 'fractional-explicit-at-dpr-125',
    source: 'sizes written by drags on a 125% display, persisted with their fractions',
    stress: 'fractional stored sizes in a fractional container',
    container: DPR_125_LAPTOP,
    items: [
      item('a', { placement: { size: { w: 240.4 } } }),
      item('b'),
      item('c', { placement: { size: { w: 300.8 } } }),
    ],
    options: { axis: 'x', gap: 1, resizeMode: 'neighbor' },
  },
  {
    id: 'negative-explicit',
    source: 'a consumer patchPlacement computing a size from a stale, larger container',
    stress: 'a stored size below zero',
    container: { w: 300, h: 50 },
    items: [item('a', { placement: { size: { w: -40 } } }), item('b')],
    options: { axis: 'x', fill: true },
  },
];
