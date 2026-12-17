import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type Rect } from '../../../index.js';
import { hitArea } from '../../affordance-hit.js';
import { presetAffordances, presetPlacedPaint } from './SplitPreview.js';

const first = createNode({ id: asNodeId('first') });
const next = createNode({ id: asNodeId('next') });
const rect = (z: number): Rect => ({ x: 0, y: 0, w: 4, h: 20, z });

describe('preset affordance paint', () => {
  it('paints a fractional seam above the lower pane and below the upper pane', () => {
    const drawn = new Map([
      [first.id, rect(2.1)],
      [next.id, rect(2.4)],
    ]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const [seam] = presetAffordances(
      [{ id: 'seam', kind: 'resize-x', rect: rect(2.2) }],
      drawn,
      paint,
      undefined,
    );
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBe(paint.depths.get(first.id));
    expect(seam!.rect.z).toBeLessThan(paint.depths.get(next.id)!);
  });

  it('keeps a single-pane strip seam above an equal-depth neighbor', () => {
    const drawn = new Map([
      [first.id, rect(0)],
      [next.id, rect(0)],
    ]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const [seam] = presetAffordances(
      [
        {
          id: 'seam',
          kind: 'resize-x',
          rect: rect(0),
          childId: first.id,
          affects: [first.id],
          sharedPaint: true,
        },
      ],
      drawn,
      paint,
      undefined,
    );
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBe(paint.depths.get(next.id));
  });

  it('honors the extra layer of a sticky grid cell resize grip', () => {
    const drawn = new Map([
      [first.id, rect(2)],
      [next.id, rect(2)],
    ]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const [grip] = presetAffordances(
      [{ id: 'resize', kind: 'resize-x', rect: rect(3), childId: first.id, affects: [first.id] }],
      drawn,
      paint,
      undefined,
    );
    expect(grip!.rect.z).toBeGreaterThan(paint.depths.get(next.id)!);
  });
});
