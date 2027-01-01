import { components, cssLength } from '../../css-length.js';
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
  // A used auto-fit track that collapsed holds nothing.
  let tracks = 0;
  for (const size of template.split(/\s+/)) {
    if (Number.parseFloat(size) > 0 && ++tracks === 2) break;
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
    return css?.display.startsWith('inline') ?? false;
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

type CrossLine = { start: number; end: number };
type PaneRect = (pane: DropChild) => Rect | ScreenRect;
const screenPaneRect: PaneRect = (pane) => pane.rect;
export const layoutPaneRect: PaneRect = (pane) => pane.layoutRect ?? pane.rect;

export function wrapsFlex(css: CSSStyleDeclaration | undefined): css is CSSStyleDeclaration {
  return isFlex(css) && css.flexWrap.startsWith('wrap');
}

export function flexLines(
  panes: DropChild[],
  element: Element,
  css: CSSStyleDeclaration,
  axis: 'x' | 'y',
  layoutAxis: 'x' | 'y',
  direction: number,
  descending: boolean,
  styles: ReadonlyMap<string, CSSStyleDeclaration>,
  rectOf: PaneRect = screenPaneRect,
): Map<DropChild, CrossLine> {
  const across = otherAxis(axis);
  const mainLength = axis === 'x' ? 'w' : 'h';
  const crossLength = across === 'x' ? 'w' : 'h';
  const gap = layoutAxis === (isVerticalWriting(css) ? 'y' : 'x') ? css.columnGap : css.rowGap;
  const content = gap.includes('%') ? contentBoxSize(element) : undefined;
  const mainSize = layoutAxis === 'x' ? content?.w : content?.h;
  const scale = Math.abs(direction);
  const spacing = (cssLength(gap, mainSize ?? 0) || 0) * scale;
  const localDescending = descending !== direction < 0;
  const low = layoutAxis === 'x' ? 'marginLeft' : 'marginTop';
  const high = layoutAxis === 'x' ? 'marginRight' : 'marginBottom';
  const lines = new Map<DropChild, CrossLine>();
  let edge = -Infinity;
  let line: CrossLine | undefined;
  // Flex fills its lines in order-modified document order. The input array
  // belongs to this sample, and a stable sort preserves the DOM ties.
  const orderOf = (pane: DropChild) => Number(styles.get(pane.id)?.order) || 0;
  panes.sort((a, b) => orderOf(a) - orderOf(b));
  for (const pane of panes) {
    if (pane.flowInline === undefined) continue;
    const rect = rectOf(pane);
    const style = styles.get(pane.id);
    const before = (Number.parseFloat(style?.[localDescending ? high : low] ?? '') || 0) * scale;
    const after = (Number.parseFloat(style?.[localDescending ? low : high] ?? '') || 0) * scale;
    const start = descending ? -rect[axis] - rect[mainLength] : rect[axis];
    const crossStart = rect[across];
    const crossEnd = crossStart + rect[crossLength];
    if (!line || start - before < edge + spacing - 0.5) line = { start: crossStart, end: crossEnd };
    else {
      line.start = Math.min(line.start, crossStart);
      line.end = Math.max(line.end, crossEnd);
    }
    edge = start + rect[mainLength] + after;
    lines.set(pane, line);
  }
  return lines;
}

/** A test for whether a pane starts in the same cross-axis track as the reference pane. */
export type GridLine = (reference: DropChild) => ((pane: DropChild) => boolean) | undefined;

export function cssGridLine(
  el: Element,
  css: CSSStyleDeclaration,
  layoutAxis: 'x' | 'y',
  rectOf: PaneRect,
): GridLine {
  const across = otherAxis(layoutAxis);
  const inline = across === (isVerticalWriting(css) ? 'y' : 'x');
  const reverse = descendingFlow(css, across, false);
  const leading = (pane: DropChild) => {
    const rect = rectOf(pane);
    return reverse ? rect[across] + (across === 'x' ? rect.w : rect.h) : rect[across];
  };
  return (reference) => {
    const template = inline ? css.gridTemplateColumns : css.gridTemplateRows;
    const sizes = components(template.replace(/\[[^\]]*\]/g, '')).map((track) =>
      cssLength(track, 0),
    );
    if (sizes.length < 2 || sizes.some(Number.isNaN)) return undefined;
    const content = contentBoxSize(el);
    const span = across === 'x' ? content.w : content.h;
    const gap = cssLength(inline ? css.columnGap : css.rowGap, span) || 0;
    if (reverse) sizes.reverse();
    const unoccupied =
      span - sizes.reduce((total, size) => total + size, 0) - gap * (sizes.length - 1);
    const align = inline ? css.justifyContent : css.alignContent;
    const shared = Math.max(0, unoccupied);
    const extra =
      align === 'space-between'
        ? shared / (sizes.length - 1)
        : align === 'space-around'
          ? shared / sizes.length
          : align === 'space-evenly'
            ? shared / (sizes.length + 1)
            : 0;
    const alignment = align.replace(/^(safe|unsafe) /, '');
    const offset =
      alignment === 'center'
        ? unoccupied / 2
        : align === 'space-around'
          ? extra / 2
          : align === 'space-evenly'
            ? extra
            : alignment === 'right' ||
                ((alignment === 'end' || alignment === 'flex-end') && !reverse) ||
                ((alignment === 'start' ||
                  alignment === 'flex-start' ||
                  alignment === 'normal' ||
                  !alignment) &&
                  reverse)
              ? unoccupied
              : 0;
    const padding = Number.parseFloat(across === 'x' ? css.paddingLeft : css.paddingTop) || 0;
    // Layout coordinates start inside the border. The track starts at the content box.
    let start = padding + (align.startsWith('safe ') ? Math.max(0, offset) : offset);
    const at = leading(reference) + (reverse ? -0.25 : 0.25);
    for (const size of sizes) {
      const end = start + size;
      if (at >= start && at <= end) {
        const min = start;
        return (pane) => {
          const edge = leading(pane) + (reverse ? -0.25 : 0.25);
          return edge >= min && edge <= end;
        };
      }
      start = end + gap + extra;
    }
    return undefined;
  };
}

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
  lines?: ReadonlyMap<DropChild, CrossLine>,
  gridLine?: GridLine,
): number {
  const across = otherAxis(axis);
  const end = (rect: Rect | ScreenRect, on: 'x' | 'y') => rect[on] + (on === 'x' ? rect.w : rect.h);
  const away = (pane: DropChild, on: 'x' | 'y') => {
    const rect = rectOf(pane);
    return Math.max(rect[on] - point[on], point[on] - end(rect, on), 0);
  };
  const crossStart = (pane: DropChild) => lines?.get(pane)?.start ?? rectOf(pane)[across];
  const crossEnd = (pane: DropChild) => lines?.get(pane)?.end ?? end(rectOf(pane), across);
  const crossDistance = (pane: DropChild) =>
    Math.max(crossStart(pane) - point[across], point[across] - crossEnd(pane), 0);
  const overlaps = (pane: DropChild, other: DropChild) => {
    if (lines) return lines.get(pane) === lines.get(other);

    const a = rectOf(pane);
    const b = rectOf(other);
    return a[across] === b[across] || (a[across] < end(b, across) && end(a, across) > b[across]);
  };
  let near = front && away(front, axis) === 0 && away(front, across) === 0 ? front : undefined;
  if (!near) {
    const isAhead = (pane: DropChild) => crossStart(pane) > point[across] !== backwards;
    const firstOnLine = (next: DropChild): number => {
      let first = next;
      let start = rectOf(next)[axis];
      const startsOnLine = gridLine?.(next);
      for (const pane of panes) {
        if (!isAhead(pane) || !(startsOnLine ? startsOnLine(pane) : overlaps(pane, next))) continue;
        const at = rectOf(pane)[axis];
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
    if (!oneLine) {
      let next: DropChild | undefined;
      let last: DropChild | undefined;
      let nextDistance = Infinity;
      let lastDistance = Infinity;
      for (const pane of panes) {
        const distance = crossDistance(pane);
        if (distance === 0) {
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
      let next: DropChild | undefined;
      let before = Infinity;
      let after = Infinity;
      for (const pane of panes) {
        if (away(pane, axis) !== 0) continue;
        const distance = away(pane, across);
        if (distance === 0) continue;
        if (!isAhead(pane)) before = Math.min(before, distance);
        else if (distance < after) {
          after = distance;
          next = pane;
        }
      }
      if (next && before + after <= spanningGutter + 0.5) return firstOnLine(next);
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
