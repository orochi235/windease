import { type RefObject, useLayoutEffect, useState } from 'react';
import { childElementsForContainer } from '../../dnd/insertionIndex.js';
import { dropRect, elementFrame } from '../../element-frame.js';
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
      let next = { ...frame.rectOf(child.element), z };
      if (drawn) {
        const corners = [
          frame.toLayout(onScreen({ x: drawn.left, y: drawn.top })),
          frame.toLayout(onScreen({ x: drawn.right, y: drawn.top })),
          frame.toLayout(onScreen({ x: drawn.left, y: drawn.bottom })),
          frame.toLayout(onScreen({ x: drawn.right, y: drawn.bottom })),
        ];
        const xs = corners.map(({ x }) => x);
        const ys = corners.map(({ y }) => y);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        next = { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, z };
      }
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
