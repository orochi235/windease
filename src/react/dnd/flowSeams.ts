import { cssLength } from '../../css-length.js';
import { axisFromRects } from '../../dnd/insertionIndex.js';
import type { Rect } from '../../layout-types.js';
import type { ScreenPoint, ScreenRect } from '../../space.js';
import { contentBoxSize, renderedChildren } from '../../view-dom.js';

/** A pane a drop can land beside, and its box on screen. */
export type DropChild = { id: string; rect: ScreenRect; flowInline?: boolean; layoutRect?: Rect };

export function otherAxis(axis: 'x' | 'y'): 'x' | 'y' {
  return axis === 'x' ? 'y' : 'x';
}

export function flowAxis(
  rects: readonly { rect: Rect | ScreenRect }[],
  css: CSSStyleDeclaration | undefined,
  loneInline: boolean,
  grid: ReturnType<typeof gridFlow>,
): 'x' | 'y' {
  const vertical = isVerticalWriting(css);
  if (isFlex(css)) {
    const rows = !css.flexDirection.startsWith('column');
    return vertical === rows ? 'y' : 'x';
  }
  const block = vertical ? 'x' : 'y';
  if (!grid) {
    const inline = otherAxis(block);
    if (rects.length > 1) return axisFromRects(rects, inline, true);
    return loneInline ? inline : block;
  }
  const { preferred, tracks } = grid;
  if (tracks > 1) return preferred;
  if (tracks === 1) return otherAxis(preferred);
  return rects.length < 2 ? preferred : axisFromRects(rects, preferred);
}

export function gridFlow(css: CSSStyleDeclaration | undefined) {
  if (!isGrid(css)) return undefined;
  const columns = css.gridAutoFlow.includes('column');
  const template = columns ? css.gridTemplateRows : css.gridTemplateColumns;
  let tracks = 0;
  if (template.startsWith('subgrid ')) {
    // A used subgrid serializes one line-name list per edge, even for unnamed lines.
    for (let line = template.indexOf('['); line !== -1 && tracks < 2; ) {
      line = template.indexOf('[', line + 1);
      if (line !== -1) tracks++;
    }
  } else {
    // A used auto-fit track that collapsed holds nothing.
    for (const size of template.split(/\s+/)) {
      if (Number.parseFloat(size) > 0 && ++tracks === 2) break;
    }
  }
  const block = isVerticalWriting(css) ? 'x' : 'y';
  return { preferred: columns ? block : otherAxis(block), tracks };
}

function isGrid(css: CSSStyleDeclaration | undefined): css is CSSStyleDeclaration {
  return (
    css !== undefined && ['grid', 'inline-grid', 'inline grid', 'block grid'].includes(css.display)
  );
}

function isFlex(
  css: CSSStyleDeclaration | undefined,
): css is CSSStyleDeclaration & { display: 'flex' | 'inline-flex' | 'inline flex' | 'block flex' } {
  return !!css && ['flex', 'inline-flex', 'inline flex', 'block flex'].includes(css.display);
}

/** The inline or block role of the pane's in-flow box, if it has one. */
export function flowInline(el: Element, css: CSSStyleDeclaration | undefined): boolean | undefined {
  if (css?.display !== 'contents') {
    if (css?.position === 'absolute' || css?.position === 'fixed' || css?.display === 'none')
      return undefined;
    // A bare ruby display has an inline outer role.
    return css?.display === 'ruby' || (css?.display.startsWith('inline') ?? false);
  }
  let inline: boolean | undefined;
  const view = el.ownerDocument.defaultView;
  for (const child of renderedChildren(el)) {
    if (child.nodeType === 3 && child.textContent?.trim()) inline = true;
    if (child.nodeType !== 1) continue;
    const element = child as Element;
    const role = flowInline(element, view?.getComputedStyle(element));
    if (role === false) return false;
    if (role === true) inline = true;
  }
  return inline;
}

function isVerticalWriting(css: CSSStyleDeclaration | undefined): boolean {
  return /^(vertical|sideways)-/.test(css?.writingMode ?? '');
}

function descendingFlow(
  css: CSSStyleDeclaration | undefined,
  axis: 'x' | 'y',
  main = true,
): boolean {
  const inline = axis === (isVerticalWriting(css) ? 'y' : 'x');
  const naturalReverse = inline
    ? (css?.direction === 'rtl') !== (css?.writingMode === 'sideways-lr' && axis === 'y')
    : axis === 'x' && /^(vertical|sideways)-rl$/.test(css?.writingMode ?? '');
  return naturalReverse !== (main && isFlex(css) && css.flexDirection.endsWith('-reverse'));
}

type PaneRect = (pane: DropChild) => Rect | ScreenRect;
const screenPaneRect: PaneRect = (pane) => pane.rect;
export const layoutPaneRect: PaneRect = (pane) => pane.layoutRect ?? pane.rect;

/** A test for whether a pane starts in the same cross-axis track as the reference pane. */
export type GridLine = (reference: DropChild) => ((pane: DropChild) => boolean) | undefined;

/**
 * The seam a point asks for among panes that CSS or a grid laid out in lines: the near side of the
 * pane under it, or else of the nearest pane on its line. In the gutter between two lines it is the
 * seam before the next one, and past the last line the end. Lines further apart than the gutter have
 * margins or stretched space between them, which goes to the nearer line.
 */
export function seamInLines(
  panes: readonly DropChild[],
  front: DropChild | undefined,
  point: Pick<ScreenPoint, 'x' | 'y'>,
  axis: 'x' | 'y',
  { oneLine, gutter, spanningGutter, descending, backwards }: FlowDirection,
  rectOf: PaneRect = screenPaneRect,
  gridLine?: GridLine,
): number {
  const across = otherAxis(axis);
  const end = (rect: Rect | ScreenRect, on: 'x' | 'y') => rect[on] + (on === 'x' ? rect.w : rect.h);
  const away = (pane: DropChild, on: 'x' | 'y') => {
    const rect = rectOf(pane);
    return Math.max(rect[on] - point[on], point[on] - end(rect, on), 0);
  };
  const crossStart = (pane: DropChild) => rectOf(pane)[across];
  const crossEnd = (pane: DropChild) => end(rectOf(pane), across);
  const crossDistance = (pane: DropChild) =>
    Math.max(crossStart(pane) - point[across], point[across] - crossEnd(pane), 0);
  const overlaps = (pane: DropChild, other: DropChild) => {
    const a = rectOf(pane);
    const b = rectOf(other);
    return a[across] === b[across] || (a[across] < end(b, across) && end(a, across) > b[across]);
  };
  let near = front && away(front, axis) === 0 && away(front, across) === 0 ? front : undefined;
  if (!near) {
    const isAhead = (pane: DropChild) =>
      backwards ? crossEnd(pane) < point[across] : crossStart(pane) > point[across];
    const firstOnLine = (next: DropChild): number => {
      let first = next;
      const mainStart = (pane: DropChild) =>
        descending ? end(rectOf(pane), axis) : rectOf(pane)[axis];
      let start = mainStart(next);
      const startsOnLine = gridLine?.(next);
      const leading = backwards ? crossEnd : crossStart;
      const trailing = backwards ? crossStart : crossEnd;
      const direction = backwards ? -1 : 1;
      let lineEnd = Infinity;
      if (!startsOnLine) {
        for (const pane of panes) {
          if (isAhead(pane) && overlaps(pane, next))
            lineEnd = Math.min(lineEnd, direction * trailing(pane));
        }
      }
      for (const pane of panes) {
        if (!isAhead(pane)) continue;
        if (
          startsOnLine
            ? !startsOnLine(pane)
            : !overlaps(pane, next) || (pane !== next && direction * leading(pane) >= lineEnd)
        )
          continue;
        const at = mainStart(pane);
        if (
          (descending ? at > start : at < start) ||
          (at === start && away(pane, across) < away(first, across))
        ) {
          first = pane;
          start = at;
        }
      }
      return panes.indexOf(first);
    };
    let nearestLine: DropChild | undefined;
    let latestStart = -Infinity;
    let earliestEnd = Infinity;
    let nearestSpanningPane = Infinity;
    if (!oneLine) {
      let next: DropChild | undefined;
      let last: DropChild | undefined;
      let nextDistance = Infinity;
      let lastDistance = Infinity;
      for (const pane of panes) {
        const distance = crossDistance(pane);
        if (distance === 0) {
          if (spanningGutter > 0)
            nearestSpanningPane = Math.min(nearestSpanningPane, away(pane, axis));
          latestStart = Math.max(latestStart, crossStart(pane));
          earliestEnd = Math.min(earliestEnd, crossEnd(pane));
        } else if (isAhead(pane)) {
          if (distance < nextDistance) {
            next = pane;
            nextDistance = distance;
          }
        } else if (distance < lastDistance) {
          last = pane;
          lastDistance = distance;
        }
      }
      if (latestStart === -Infinity) {
        if (!next) return panes.length;
        if (!last || nextDistance + lastDistance <= gutter + 0.5) return firstOnLine(next);
        nearestLine =
          nextDistance < lastDistance ||
          (nextDistance === lastDistance && panes.indexOf(next) < panes.indexOf(last))
            ? next
            : last;
      }
    }
    if (!oneLine && !nearestLine && spanningGutter > 0) {
      let previous: DropChild | undefined;
      let next: DropChild | undefined;
      let before = Infinity;
      let after = Infinity;
      let previousSide = Infinity;
      let nextSide = Infinity;
      for (const pane of panes) {
        const acrossGap = away(pane, across);
        if (acrossGap === 0 || acrossGap > spanningGutter + 0.5) continue;
        const alongGap = away(pane, axis);
        if (alongGap > nearestSpanningPane) continue;
        if (isAhead(pane)) {
          if (alongGap < nextSide || (alongGap === nextSide && acrossGap < after)) {
            next = pane;
            nextSide = alongGap;
            after = acrossGap;
          }
        } else if (alongGap < previousSide || (alongGap === previousSide && acrossGap < before)) {
          previous = pane;
          previousSide = alongGap;
          before = acrossGap;
        }
      }
      if (previous && next && before + after <= spanningGutter + 0.5) {
        // The same row gutter remains reachable from an inline gap when the
        // boxes on either side of the row gutter share an inline interval.
        const a = rectOf(previous);
        const b = rectOf(next);
        if (a[axis] <= end(b, axis) && b[axis] <= end(a, axis)) return firstOnLine(next);
      }
    }
    for (const pane of panes) {
      // A pane spanning two lines shares each with the panes beside it, but does not join them.
      if (!oneLine) {
        const start = crossStart(pane);
        const edge = crossEnd(pane);
        const sameLine = nearestLine
          ? pane === nearestLine || overlaps(pane, nearestLine)
          : crossDistance(pane) === 0 ||
            (start < earliestEnd && (edge > latestStart || start === latestStart));
        if (!sameLine) continue;
      }
      const closer = near
        ? away(near, axis) - away(pane, axis) || away(near, across) - away(pane, across)
        : 0;
      if (closer >= 0) near = pane;
    }
  }
  if (!near) return panes.length;
  const rect = rectOf(near);
  const past = point[axis] - (rect[axis] + end(rect, axis)) / 2;
  return panes.indexOf(near) + Number(descending ? past <= 0 : past >= 0);
}

type FlowDirection = {
  /** Every pane is on one line, however far across it one sits. */
  oneLine: boolean;
  /** The widest space between two lines that is a gutter, on screen. */
  gutter: number;
  spanningGutter: number;
  /** Along a line, and from one line to the next, panes run from high to low on screen. */
  descending: boolean;
  backwards: boolean;
};

/** How panes run on screen, for a container CSS lays out, or without `css` a placed grid. */
export function flowDirection(
  element: Element,
  css: CSSStyleDeclaration | undefined,
  placedGap: number | undefined,
  layoutAxis: 'x' | 'y',
  axis: 'x' | 'y',
  sign: (screenAxis: 'x' | 'y') => number,
  grid: ReturnType<typeof gridFlow>,
): FlowDirection {
  const vertical = isVerticalWriting(css);
  const across = sign(otherAxis(axis));
  const rowGap = (layoutAxis === 'x') !== vertical;
  const gap = css && (grid || isFlex(css)) ? (rowGap ? css.rowGap : css.columnGap) : undefined;
  let reference = 0;
  if (gap?.includes('%')) {
    const { w, h } = contentBoxSize(element);
    reference = rowGap !== vertical ? h : w;
  }
  const gutter =
    placedGap ?? (gap === undefined ? Infinity : Math.max(0, cssLength(gap, reference) || 0));
  return {
    oneLine: isFlex(css)
      ? !css.flexWrap.startsWith('wrap')
      : grid
        ? grid.tracks === 1 && layoutAxis !== grid.preferred
        : placedGap === undefined && layoutAxis === (vertical ? 'x' : 'y'),
    gutter: gutter * Math.abs(across),
    spanningGutter: (grid || placedGap !== undefined ? gutter : 0) * Math.abs(across),
    descending: descendingFlow(css, layoutAxis) !== sign(axis) < 0,
    backwards:
      (descendingFlow(css, otherAxis(layoutAxis), false) !== across < 0) !==
      (isFlex(css) && css.flexWrap === 'wrap-reverse'),
  };
}
