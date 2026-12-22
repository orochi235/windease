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
    const seams = [{ id: 'seam', kind: 'resize-x', rect: rect(2.2) }];
    const paint = presetPlacedPaint(drawn, [first, next], seams)!;
    const [seam] = presetAffordances(seams, drawn, paint, undefined, (id) => drawn.has(id));
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBeGreaterThanOrEqual(paint.depths.get(first.id)!);
    expect(seam!.rect.z).toBeLessThan(paint.depths.get(next.id)!);
  });

  it('keeps a single-pane strip seam above an equal-depth neighbor', () => {
    const drawn = new Map([
      [first.id, rect(0)],
      [next.id, rect(0)],
    ]);
    const seams = [
      {
        id: 'seam',
        kind: 'resize-x',
        rect: rect(0),
        childId: first.id,
        affects: [first.id],
        sharedPaint: true as const,
      },
    ];
    const paint = presetPlacedPaint(drawn, [first, next], seams)!;
    const [seam] = presetAffordances(seams, drawn, paint, undefined, (id) => drawn.has(id));
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBe(paint.depths.get(next.id));
  });

  it('honors the extra layer of a sticky grid cell resize grip', () => {
    const drawn = new Map([
      [first.id, rect(2)],
      [next.id, rect(2)],
    ]);
    const grips = [
      { id: 'resize', kind: 'resize-x', rect: rect(3), childId: first.id, affects: [first.id] },
    ];
    const paint = presetPlacedPaint(drawn, [first, next], grips)!;
    const [grip] = presetAffordances(grips, drawn, paint, undefined, (id) => drawn.has(id));
    expect(grip!.rect.z).toBeGreaterThan(paint.depths.get(next.id)!);
  });

  it('keeps the explicit layer a strategy gave a control above its pane', () => {
    const drawn = new Map([
      [first.id, rect(1)],
      [next.id, rect(1)],
    ]);
    const controls = [
      { id: 'low', kind: 'click', rect: rect(0), paintDepth: 10 },
      { id: 'own', kind: 'click', rect: rect(1), paintDepth: 10, childId: first.id },
    ];
    const paint = presetPlacedPaint(drawn, [first, next], controls)!;
    for (const control of presetAffordances(controls, drawn, paint, undefined, () => true)) {
      expect(control.paintDepth).toBeGreaterThan(paint.depths.get(next.id)!);
      expect(control.rect.z).toBe(control.paintDepth);
    }
  });

  it('keeps a tab for a pane the strategy withheld, and none for a pane nobody draws', () => {
    const drawn = new Map([[first.id, rect(0)]]);
    const tab = (childId: string) => ({
      id: `tab-${childId}`,
      kind: 'click',
      rect: rect(0),
      childId,
    });
    const tabs = [tab(first.id), tab(next.id), tab('undrawn')];
    const paint = presetPlacedPaint(drawn, [first, next], tabs)!;
    const kept = presetAffordances(
      tabs,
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
  const shadeAt = (incomingZ: number, controls: readonly number[] = []) => {
    const drawn = new Map([
      [first.id, rect(1)],
      [next.id, rect(3)],
    ]);
    const paint = presetPlacedPaint(
      drawn,
      [first, next],
      controls.map((z) => ({ id: `at-${z}`, kind: 'click', rect: rect(z) })),
    )!;
    const placements = new Map([...drawn, [incoming, rect(incomingZ)]]);
    return presetSplitShade(drawn, state, { placements, unplaced: [], settleMs: 0 }, true, paint);
  };

  it('paints an undrawn incoming pane’s half at that pane’s depth', () => {
    expect(shadeAt(1)).toMatchObject({ id: first.id, style: { zIndex: 1 } });
    expect(shadeAt(2)).toMatchObject({ id: first.id, style: { zIndex: 2 } });
    // Sharing a layer with a drawn pane, it follows that pane in the DOM.
    expect(shadeAt(3)).toMatchObject({ id: next.id, style: { zIndex: 3 } });
  });

  it('follows a drawn pane past the controls painted between it and the incoming one', () => {
    // Slots: first 1, control 2, next 4, control 5.
    expect(shadeAt(3.4, [1.2, 3.2])).toMatchObject({ id: next.id, style: { zIndex: 4 } });
  });
});
