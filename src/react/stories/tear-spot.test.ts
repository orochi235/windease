import { describe, expect, it } from 'vitest';
import { openSpotFor } from './tear-spot.js';

describe('openSpotFor', () => {
  const size = { w: 280, h: 450 };
  const minimum = { w: 120, h: 51 };
  const bounds = { w: 900, h: 480 };

  it('keeps the opening margin when the canvas is clear', () => {
    expect(openSpotFor(size, { w: 900, h: 500 }, { avoid: [], controls: [] }, minimum)).toEqual({
      ...size,
      x: 40,
      y: 40,
    });
  });

  it('makes room for controls when a full-size palette cannot fit', () => {
    const controls = [60, 370, 650].map((x) => ({ x, y: 26, w: 45, h: 22 }));
    expect(openSpotFor(size, bounds, { avoid: controls, controls }, minimum)).toEqual({
      x: 0,
      y: 48,
      w: 280,
      h: 432,
    });
  });

  it('looks along the studio edges before overlapping another pane', () => {
    const avoid = [
      { x: 300, y: 30, ...size },
      { x: 620, y: 0, ...size },
    ];
    expect(openSpotFor(size, bounds, { avoid, controls: [] }, minimum)?.x).toBeLessThanOrEqual(20);
  });
});
