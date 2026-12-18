import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type Rect } from '../../../index.js';
import { hitArea } from '../../affordance-hit.js';
import { presetAffordances, presetPlacedPaint, presetSplitShade } from './SplitPreview.js';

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
      (id) => drawn.has(id),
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
      (id) => drawn.has(id),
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
      (id) => drawn.has(id),
    );
    expect(grip!.rect.z).toBeGreaterThan(paint.depths.get(next.id)!);
  });

  it('keeps the explicit layer a strategy gave a control above its pane', () => {
    const drawn = new Map([
      [first.id, rect(1)],
      [next.id, rect(1)],
    ]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const controls = [
      { id: 'low', kind: 'click', rect: rect(0), paintDepth: 10 },
      { id: 'own', kind: 'click', rect: rect(1), paintDepth: 10, childId: first.id },
    ];
    for (const control of presetAffordances(controls, drawn, paint, undefined, () => true)) {
      expect(control.paintDepth).toBeGreaterThan(paint.depths.get(next.id)!);
      expect(control.rect.z).toBe(control.paintDepth);
    }
  });

  it('keeps a tab for a pane the strategy withheld, and none for a pane nobody draws', () => {
    const drawn = new Map([[first.id, rect(0)]]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const tab = (childId: string) => ({
      id: `tab-${childId}`,
      kind: 'click',
      rect: rect(0),
      childId,
    });
    const kept = presetAffordances(
      [tab(first.id), tab(next.id), tab('undrawn')],
      drawn,
      paint,
      undefined,
      (id) => id === first.id || id === next.id,
    );
    expect(kept.map(({ id }) => id)).toEqual(['tab-first', 'tab-next']);
  });
});

describe('preset split shade', () => {
  const incoming = asNodeId('incoming');
  const state = {
    preview: undefined,
    sourceId: incoming,
    drawSplit: { ontoId: first.id, edge: 'start' as const, axis: 'x' as const },
    laidOut: true,
  };
  const shadeAt = (incomingZ: number) => {
    const drawn = new Map([
      [first.id, rect(1)],
      [next.id, rect(3)],
    ]);
    const paint = presetPlacedPaint(drawn, [first, next])!;
    const placements = new Map([...drawn, [incoming, rect(incomingZ)]]);
    return presetSplitShade(drawn, state, { placements, unplaced: [], settleMs: 0 }, true, paint);
  };

  it('paints an undrawn incoming pane’s half at that pane’s depth', () => {
    expect(shadeAt(1)).toMatchObject({ id: first.id, style: { zIndex: 1 } });
    expect(shadeAt(2)).toMatchObject({ id: first.id, style: { zIndex: 2 } });
    // Sharing a layer with a drawn pane, it follows that pane in the DOM.
    expect(shadeAt(3)).toMatchObject({ id: next.id, style: { zIndex: 3 } });
  });
});
