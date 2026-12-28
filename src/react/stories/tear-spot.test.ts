import { describe, expect, it } from 'vitest';
import { openSpotFor } from './tear-spot.js';

describe('openSpotFor', () => {
  const size = { w: 280, h: 450 };
  const bounds = { w: 900, h: 480 };

  it('keeps the opening margin when the canvas is clear', () => {
    expect(openSpotFor(size, { w: 900, h: 500 }, { avoid: [], controls: [] })).toEqual({
      x: 40,
      y: 40,
    });
  });

  it('looks along the studio edges before overlapping another pane', () => {
    const avoid = [
      { x: 300, y: 30, ...size },
      { x: 620, y: 0, ...size },
    ];
    expect(openSpotFor(size, bounds, { avoid, controls: [] }).x).toBeLessThanOrEqual(20);
  });
});
