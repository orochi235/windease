import { expect, it } from 'vitest';
import type { Affordance } from './layout-types.js';

it('keeps free-travel axes and bounded resize metadata in separate forms', () => {
  const base = { id: 'handle', kind: 'resize-x' as const, rect: { x: 0, y: 0, z: 0, w: 5, h: 20 } };
  const bounds = {
    orientation: 'horizontal' as const,
    valueNow: 10,
    valueMin: 5,
    valueMax: 20,
    atMin: false,
    atMax: false,
  };
  const bury = { atMax: 'pane', threshold: 15 };
  const range: Affordance = { ...base, bounds, bury, buryTravel: { min: 5, max: 10 } };
  const free: Affordance = { ...base, travel: { x: true } };
  // @ts-expect-error bounded handles use their range instead of free-travel axes
  const mixed: Affordance = { ...base, bounds, travel: { y: true } };
  // @ts-expect-error a bury action needs the bounds it can overshoot
  const unbounded: Affordance = { ...base, bury };
  expect([range, free, mixed, unbounded]).toHaveLength(4);
});
