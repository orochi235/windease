import { type RefObject, useLayoutEffect, useState } from 'react';
import { childElementsForContainer } from '../../dnd/insertionIndex.js';
import { dropRect, type ElementFrame, elementFrame } from '../../element-frame.js';
import type { NodeId, Rect } from '../../index.js';
import { paintDepthsFor, paintRankOf } from '../../paint-rank.js';
import { onScreen } from '../../space.js';
import { type DropPreviewState, splitPreviewStyle } from '../dnd/useDropPreview.js';
import type { useChildren } from '../hooks.js';

export function flowPaintDepth(children: ReturnType<typeof useChildren>, raises: boolean) {
  if (!raises && !children.some((child) => paintRankOf(child) !== 0)) return undefined;
  const ranks = new Map(
    children
      .filter(({ lifecycle }) => lifecycle.state === 'visible')
      .map((child) => [child.id, paintRankOf(child)]),
  );
  return paintDepthsFor([...ranks.keys()], (id) => ranks.get(id) ?? 0);
}

function contentsInLayout(frame: ElementFrame, bounds: DOMRect, z: number): Rect {
  const tl = frame.toLayout(onScreen({ x: bounds.left, y: bounds.top }));
  const tr = frame.toLayout(onScreen({ x: bounds.right, y: bounds.top }));
  const bl = frame.toLayout(onScreen({ x: bounds.left, y: bounds.bottom }));
  const br = frame.toLayout(onScreen({ x: bounds.right, y: bounds.bottom }));
  const x = Math.min(tl.x, tr.x, bl.x, br.x);
  const y = Math.min(tl.y, tr.y, bl.y, br.y);
  return {
    x,
    y,
    w: Math.max(tl.x, tr.x, bl.x, br.x) - x,
    h: Math.max(tl.y, tr.y, bl.y, br.y) - y,
    z,
  };
}

export function FlowSplitPreview({
  container,
  split,
}: {
  container: RefObject<HTMLDivElement | null>;
  split: NonNullable<DropPreviewState['drawSplit']>;
}) {
  const [rect, setRect] = useState<Rect | null>(null);
  useLayoutEffect(() => {
    const view = container.current?.ownerDocument.defaultView;
    if (!view) return;
    const measure = () => {
      const box = container.current;
      if (!box) return;
      const child = childElementsForContainer(box).find(({ id }) => id === split.ontoId);
      if (!child) {
        setRect(null);
        return;
      }
      // The pane's own layer, whether a paint rank or the consumer's CSS set it.
      const css = view.getComputedStyle(child.element);
      const z = Number.parseInt(css.zIndex, 10) || 0;
      const frame = elementFrame(box);
      const drawn = css.display === 'contents' ? dropRect(child.element, css) : undefined;
      if (css.display === 'contents' && !drawn) {
        setRect(null);
        return;
      }
      const next = drawn
        ? contentsInLayout(frame, drawn, z)
        : { ...frame.rectOf(child.element), z };
      setRect((old) =>
        old &&
        old.x === next.x &&
        old.y === next.y &&
        old.w === next.w &&
        old.h === next.h &&
        old.z === next.z
          ? old
          : next,
      );
    };
    // A CSS transition can move the pane without resizing it or rendering
    // React. Sample while the preview is mounted so the shade tracks it.
    let frame: number;
    const track = () => {
      measure();
      frame = view.requestAnimationFrame(track);
    };
    track();
    return () => view.cancelAnimationFrame(frame);
  }, [container, split.ontoId]);
  if (!rect) return null;
  const style = splitPreviewStyle(new Map([[split.ontoId as NodeId, rect]]), {
    preview: undefined,
    sourceId: undefined,
    drawSplit: split,
    laidOut: false,
  });
  return style ? <div className="windease-split-preview" style={style} aria-hidden="true" /> : null;
}
