import { components, cssLength, listItems } from './css-length.js';
import { pathBounds } from './react/path-bounds.js';
import { type LinearTransform, transformedBounds } from './view-dom.js';

const IDENTITY = { a: 1, b: 0, c: 0, d: 1 };

type Box = { x: number; y: number; w: number; h: number };

function fromEdges(left: number, top: number, right: number, bottom: number): Box {
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

function inset(value: string, w: number, h: number): Box {
  const [top = '0', right = top, bottom = top, left = right] = components(
    value.split(/\s+round\s+/)[0] ?? '',
  );
  let t = cssLength(top, h);
  let r = cssLength(right, w);
  let b = cssLength(bottom, h);
  let l = cssLength(left, w);
  if (l + r > w) {
    const scale = w / (l + r);
    l *= scale;
    r *= scale;
  }
  if (t + b > h) {
    const scale = h / (t + b);
    t *= scale;
    b *= scale;
  }
  return fromEdges(l, t, w - r, h - b);
}

function center(position: string, w: number, h: number): [number, number] {
  const parts = components(position);
  const axis = (p: string, span: number, end: string, start: string) =>
    p === 'center' ? span / 2 : p === end ? span : p === start ? 0 : cssLength(p, span);
  if (parts.length > 2) {
    const read = (span: number, end: string, start: string) => {
      const at = parts.findIndex((p) => p === start || p === end);
      if (at < 0) return span / 2;
      const offset = cssLength(parts[at + 1] ?? '', span);
      const edge = axis(parts[at]!, span, end, start);
      return edge + (parts[at] === end ? -1 : 1) * (Number.isFinite(offset) ? offset : 0);
    };
    return [read(w, 'right', 'left'), read(h, 'bottom', 'top')];
  }
  let [x = 'center', y = 'center'] = parts;
  if (x === 'top' || x === 'bottom' || y === 'left' || y === 'right') [x, y] = [y, x];
  return [axis(x, w, 'right', 'left'), axis(y, h, 'bottom', 'top')];
}

function nonnegativeLength(value: string, span: number): number {
  return Math.max(0, cssLength(value, span));
}

function oval(
  kind: string,
  value: string,
  w: number,
  h: number,
  { a, b, c, d }: LinearTransform,
): Box {
  const [sizes = '', position = 'center'] = value.trim().split(/(?:^|\s+)at\s+/);
  const [x, y] = center(position, w, h);
  const [horizontal = 'closest-side', vertical = 'closest-side'] = components(sizes);
  const radius = (v: string, near: number[], span: number) =>
    v === 'closest-side'
      ? Math.min(...near.map(Math.abs))
      : v === 'farthest-side'
        ? Math.max(...near.map(Math.abs))
        : nonnegativeLength(v, span);
  const circle = kind === 'circle';
  const rx = radius(
    horizontal,
    circle ? [x, w - x, y, h - y] : [x, w - x],
    circle ? Math.hypot(w, h) / Math.SQRT2 : w,
  );
  const ry = circle ? rx : radius(vertical, [y, h - y], h);
  const cx = a * x + c * y;
  const cy = b * x + d * y;
  if (rx === 0 || ry === 0) return { x: cx, y: cy, w: 0, h: 0 };
  const dx = Math.hypot(a * rx, c * ry);
  const dy = Math.hypot(b * rx, d * ry);
  return fromEdges(cx - dx, cy - dy, cx + dx, cy + dy);
}

function polygon(value: string, w: number, h: number, matrix: LinearTransform): Box | undefined {
  const points = listItems(value);
  const rule = points[0] === 'evenodd' ? 'evenodd' : 'nonzero';
  if (points[0] === 'evenodd' || points[0] === 'nonzero') points.shift();
  const vertices = points.map((point) => {
    const [left = '', top = ''] = components(point);
    const x = cssLength(left, w);
    const y = cssLength(top, h);
    return Number.isFinite(x) && Number.isFinite(y) ? `${x} ${y}` : undefined;
  });
  if (!vertices.length || vertices.includes(undefined)) return;
  return pathBounds(`M${vertices.join(' L')} Z`, matrix, rule);
}

/** A rectangle with no area remains empty in every coordinate frame. */
function rectangularBounds(matrix: LinearTransform, box: Box): Box {
  return transformedBounds(matrix, box.w <= 0 || box.h <= 0 ? { ...box, w: 0, h: 0 } : box);
}

/**
 * Seam clipping uses a rectangle enclosing the transformed CSS shape, so
 * rounded, concave and slanted clips can leave excess seam. The caller traces
 * and skips unresolved clips, including url() references.
 */
export function clipPathBounds(
  clip: string,
  reference: (name: string) => Box,
  matrix: LinearTransform = IDENTITY,
): Box | undefined {
  const value = clip.trim();
  const shape = /^(?:([\w-]+)\s+)?([a-z]+)\((.*)\)(?:\s+([\w-]+))?$/.exec(value);
  if (!shape)
    return /^(?:margin|border|padding|content|fill|stroke|view)-box$/.test(value)
      ? rectangularBounds(matrix, reference(value))
      : undefined;
  const [, first, kind, args = '', last] = shape;
  const base = reference(first ?? last ?? 'border-box');
  const { w, h } = base;
  let box: Box;
  switch (kind) {
    case 'inset':
      box = rectangularBounds(matrix, inset(args, w, h));
      break;
    case 'circle':
    case 'ellipse':
      box = oval(kind, args, w, h, matrix);
      break;
    case 'polygon': {
      const filled = polygon(args, w, h, matrix);
      if (!filled) return;
      box = filled;
      break;
    }
    case 'path': {
      const path = /^\s*(?:(evenodd|nonzero)\s*,\s*)?"([^"]*)"\s*$/i.exec(args);
      if (!path) return;
      const drawn = pathBounds(
        path[2]!,
        matrix,
        path[1]?.toLowerCase() === 'evenodd' ? 'evenodd' : 'nonzero',
      );
      if (!drawn) return;
      box = drawn;
      break;
    }
    case 'rect':
    case 'xywh': {
      const values = components(args.split(/\s+round\s+/)[0] ?? '');
      if (values.length !== 4) return;
      const edge = (i: number, span: number, fallback: number) =>
        values[i] === 'auto' ? fallback : cssLength(values[i]!, span);
      box =
        kind === 'rect'
          ? fromEdges(edge(3, w, 0), edge(0, h, 0), edge(1, w, w), edge(2, h, h))
          : {
              x: edge(0, w, 0),
              y: edge(1, h, 0),
              w: nonnegativeLength(values[2]!, w),
              h: nonnegativeLength(values[3]!, h),
            };
      box = rectangularBounds(matrix, box);
      break;
    }
    default:
      return;
  }
  if (!Object.values(box).every(Number.isFinite)) return;
  return {
    ...box,
    x: box.x + matrix.a * base.x + matrix.c * base.y,
    y: box.y + matrix.b * base.x + matrix.d * base.y,
  };
}
