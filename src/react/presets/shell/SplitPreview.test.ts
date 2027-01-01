import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type Rect } from '../../../index.js';
import { hitArea } from '../../affordance-hit.js';
import {
  presetAffordances,
  presetPlacedPaint,
  presetSplitShade,
  undrawnPreviewDepth,
} from './SplitPreview.js';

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
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBeGreaterThanOrEqual(paint.depths.get(next.id)!);
  });

  it.each([[], [0.5]])('keeps a shared seam over a z=1 pane beside panes at %s', (...others) => {
    const drawn = new Map([[first.id, rect(1)]]);
    if (others[0] !== undefined) drawn.set(next.id, rect(others[0]));
    const seams = [
      { id: 'seam', kind: 'resize-x', rect: rect(0), childId: 'a', affects: ['a', 'b'] },
    ];
    const paint = presetPlacedPaint(drawn, [first, next], seams)!;
    const [seam] = presetAffordances(seams, drawn, paint, undefined, () => true);
    expect(hitArea(seam!, 4).outerStyle.zIndex).toBeGreaterThanOrEqual(paint.depths.get(first.id)!);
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

it('orders the controls of a layout that places no panes', () => {
  const controls = [2.4, 2.1].map((z) => ({ id: `at-${z}`, kind: 'click', rect: rect(z) }));
  const paint = presetPlacedPaint(new Map(), [first], controls);
  const [upper, lower] = presetAffordances(controls, new Map(), paint, undefined, () => true);
  expect(hitArea(upper!, 4).outerStyle.zIndex).toBeGreaterThan(
    hitArea(lower!, 4).outerStyle.zIndex as number,
  );
  expect(presetPlacedPaint(new Map(), [first], [])).toBeUndefined();
});

describe('preset split shade', () => {
  const incoming = asNodeId('incoming');
  const state = {
    preview: undefined,
    sourceId: incoming,
    drawSplit: { ontoId: first.id, edge: 'start' as const, axis: 'x' as const },
    laidOut: true,
  };
  const paintAt = (
    incomingZ: number,
    controls: readonly number[] = [],
    panes: readonly [number, number] = [1, 3],
  ) => {
    const drawn = new Map([
      [first.id, rect(panes[0])],
      [next.id, rect(panes[1])],
    ]);
    const placements = new Map([...drawn, [incoming, rect(incomingZ)]]);
    const affordances = controls.map((z) => ({ id: `at-${z}`, kind: 'click', rect: rect(z) }));
    const paint = presetPlacedPaint(
      drawn,
      [first, next],
      affordances,
      undrawnPreviewDepth(placements, drawn, incoming),
    )!;
    const layout = { placements, unplaced: [], settleMs: 0 };
    return {
      shade: presetSplitShade(drawn, state, layout, true, paint)!,
      panes: [paint.depths.get(first.id)!, paint.depths.get(next.id)!] as const,
      controls: affordances.map((control) => paint.affordanceDepth(control)),
    };
  };
  const shadeAt = (incomingZ: number) => paintAt(incomingZ).shade;

  it.each([false, true])('keeps a shade without a drawn anchor (higher pane: %s)', (higher) => {
    const drawn = new Map(higher ? [[next.id, rect(3)]] : []);
    const placements = new Map([...drawn, [incoming, rect(1)]]);
    const paint = presetPlacedPaint(drawn, [next], [], 1);
    const layout = { placements, unplaced: [first.id], settleMs: 0 };

    const shade = presetSplitShade(drawn, state, layout, true, paint);
    expect(shade?.id).toBeUndefined();
    expect(shade?.style).toMatchObject({ zIndex: 1, width: rect(1).w });
  });

  it('paints an undrawn incoming pane’s half at that pane’s depth', () => {
    expect(shadeAt(1)).toMatchObject({ id: first.id, style: { zIndex: 1 } });
    expect(shadeAt(2)).toMatchObject({ id: first.id, style: { zIndex: 2 } });
    // Sharing a layer with a drawn pane, it follows that pane in the DOM.
    expect(shadeAt(3)).toMatchObject({ id: next.id, style: { zIndex: 3 } });
  });

  it('paints above the controls under the incoming pane and below those over it', () => {
    const { shade, panes, controls } = paintAt(3.4, [3.2, 3.45]);
    expect(shade.id).toBe(next.id);
    expect(shade.style.zIndex).toBeGreaterThan(panes[1]);
    expect(shade.style.zIndex).toBeGreaterThan(controls[0]!);
    expect(shade.style.zIndex).toBeLessThan(controls[1]!);
  });

  it.each([
    ['alone in its layer', [3, 4]],
    ['above a pane', [2, 3]],
    ['below a pane', [3, 2.45]],
  ] as const)('paints above a lower control %s', (_, depths) => {
    const { shade, panes, controls } = paintAt(2.4, [2.1], depths);
    expect(shade.style.zIndex).toBeGreaterThan(controls[0]!);
    for (const [i, depth] of depths.entries()) {
      if (depth > 2.4) expect(shade.style.zIndex).toBeLessThan(panes[i]!);
      else expect(shade.style.zIndex).toBeGreaterThan(panes[i]!);
    }
  });
});
