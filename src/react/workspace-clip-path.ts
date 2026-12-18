type Box = { x: number; y: number; w: number; h: number };

const numeric = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(%|px)?$/;
const token = /(?:[^\s()]+\([^()]*\)|[^\s()]+)/g;

function length(value: string, span: number): number {
  const match = numeric.exec(value);
  if (match) return Number(match[1]) * (match[2] === '%' ? span / 100 : 1);
  const calculation = /^calc\(([^\s]+) ([+-]) ([^\s]+)\)$/.exec(value);
  if (!calculation) return NaN;
  const [, left = '', op, right = ''] = calculation;
  return length(left, span) + (op === '-' ? -1 : 1) * length(right, span);
}

function fromEdges(left: number, top: number, right: number, bottom: number): Box {
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

function inset(value: string, w: number, h: number): Box {
  const [top = '0', right = top, bottom = top, left = right] =
    value.split(/\s+round\s+/)[0]?.match(token) ?? [];
  let t = length(top, h);
  let r = length(right, w);
  let b = length(bottom, h);
  let l = length(left, w);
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
  const parts = position.match(token) ?? [];
  const axis = (p: string, span: number, end: string, start: string) =>
    p === 'center' ? span / 2 : p === end ? span : p === start ? 0 : length(p, span);
  if (parts.length > 2) {
    const read = (span: number, end: string, start: string) => {
      const at = parts.findIndex((p) => p === start || p === end);
      if (at < 0) return span / 2;
      const offset = length(parts[at + 1] ?? '', span);
      const edge = axis(parts[at]!, span, end, start);
      return edge + (parts[at] === end ? -1 : 1) * (Number.isFinite(offset) ? offset : 0);
    };
    return [read(w, 'right', 'left'), read(h, 'bottom', 'top')];
  }
  let [x = 'center', y = 'center'] = parts;
  if (x === 'top' || x === 'bottom' || y === 'left' || y === 'right') [x, y] = [y, x];
  return [axis(x, w, 'right', 'left'), axis(y, h, 'bottom', 'top')];
}

function oval(kind: string, value: string, w: number, h: number): Box {
  const [sizes = '', position = 'center'] = value.trim().split(/(?:^|\s+)at\s+/);
  const [x, y] = center(position, w, h);
  const [horizontal = 'closest-side', vertical = 'closest-side'] = sizes.match(token) ?? [];
  const radius = (v: string, near: number[], span: number) =>
    v === 'closest-side'
      ? Math.min(...near.map(Math.abs))
      : v === 'farthest-side'
        ? Math.max(...near.map(Math.abs))
        : length(v, span);
  const circle = kind === 'circle';
  const rx = radius(
    horizontal,
    circle ? [x, w - x, y, h - y] : [x, w - x],
    circle ? Math.hypot(w, h) / Math.SQRT2 : w,
  );
  const ry = circle ? rx : radius(vertical, [y, h - y], h);
  return fromEdges(x - rx, y - ry, x + rx, y + ry);
}

function polygon(value: string, w: number, h: number): Box {
  const points = value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => !/^(?:evenodd|nonzero)$/.test(s));
  const x: number[] = [];
  const y: number[] = [];
  for (const point of points) {
    const [left = '', top = ''] = point.match(token) ?? [];
    x.push(length(left, w));
    y.push(length(top, h));
  }
  return fromEdges(Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y));
}

/** Bounds of a computed CSS basic shape within its reference box. */
export function clipPathBounds(clip: string, reference: (name: string) => Box): Box | undefined {
  const value = clip.trim();
  const shape = /^(?:([\w-]+)\s+)?([a-z]+)\((.*)\)(?:\s+([\w-]+))?$/.exec(value);
  if (!shape)
    return /^(?:margin|border|padding|content|fill|stroke|view)-box$/.test(value)
      ? reference(value)
      : undefined;
  const [, first, kind, args = '', last] = shape;
  const base = reference(first ?? last ?? 'border-box');
  const { w, h } = base;
  let box: Box;
  switch (kind) {
    case 'inset':
      box = inset(args, w, h);
      break;
    case 'circle':
    case 'ellipse':
      box = oval(kind, args, w, h);
      break;
    case 'polygon':
      box = polygon(args, w, h);
      break;
    case 'rect':
    case 'xywh': {
      const values = args.split(/\s+round\s+/)[0]?.match(token) ?? [];
      if (values.length !== 4) return;
      const edge = (i: number, span: number, fallback: number) =>
        values[i] === 'auto' ? fallback : length(values[i]!, span);
      box =
        kind === 'rect'
          ? fromEdges(edge(3, w, 0), edge(0, h, 0), edge(1, w, w), edge(2, h, h))
          : { x: edge(0, w, 0), y: edge(1, h, 0), w: edge(2, w, w), h: edge(3, h, h) };
      break;
    }
    default:
      return;
  }
  if (!Object.values(box).every(Number.isFinite)) return;
  return { ...box, x: box.x + base.x, y: box.y + base.y };
}
