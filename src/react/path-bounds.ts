import type { LinearTransform } from '../view-dom.js';

const IDENTITY = { a: 1, b: 0, c: 0, d: 1 };

type Point = [x: number, y: number];

/** How many numbers each path command takes. */
const ARITY: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

const NUMBER = /[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy;
/** An arc's two flags are one digit each, and may run into the number after them. */
const FLAG = /[\s,]*([01])/y;

/** The numbers after a path command, or undefined when they are not whole sets of its arguments. */
function readNumbers(command: string, args: string): number[] | undefined {
  const arity = ARITY[command];
  if (arity === undefined) return undefined;
  const numbers: number[] = [];
  const text = args.trimEnd();
  for (let at = 0; at < text.length; ) {
    const place = numbers.length % 7;
    const token = command === 'A' && (place === 3 || place === 4) ? FLAG : NUMBER;
    token.lastIndex = at;
    const read = token.exec(text);
    if (!read) return undefined;
    numbers.push(Number(read[1]));
    at = token.lastIndex;
  }
  const whole = arity ? numbers.length > 0 && numbers.length % arity === 0 : !numbers.length;
  return whole ? numbers : undefined;
}

/** Where a cubic curve turns back along one axis, as positions from 0 to 1. */
function turns(p0: number, p1: number, p2: number, p3: number): number[] {
  const a = p3 - 3 * p2 + 3 * p1 - p0;
  const b = 2 * (p2 - 2 * p1 + p0);
  const c = p1 - p0;
  const root = Math.sqrt(b * b - 4 * a * c);
  const found = Math.abs(a) < 1e-9 ? [-c / b] : [(-b + root) / (2 * a), (-b - root) / (2 * a)];
  return found.filter((t) => t > 0 && t < 1);
}

/** Flatten an SVG elliptical arc with its projected extrema retained. */
function arcPoints(
  [x0, y0]: Point,
  numbers: readonly number[],
  { a, b, c, d }: LinearTransform,
): Point[] {
  const [rawX = 0, rawY = 0, turn = 0, large = 0, sweep = 0, x1 = 0, y1 = 0] = numbers;
  let rx = Math.abs(rawX);
  let ry = Math.abs(rawY);
  if (rx === 0 || ry === 0 || (x0 === x1 && y0 === y1)) return [];
  const cos = Math.cos((turn * Math.PI) / 180);
  const sin = Math.sin((turn * Math.PI) / 180);
  const dx = (x0 - x1) / 2;
  const dy = (y0 - y1) / 2;
  const u = cos * dx + sin * dy;
  const v = cos * dy - sin * dx;
  // Radii too short to join the ends grow until they do.
  const reach = Math.hypot(u / rx, v / ry);
  if (reach > 1) {
    rx *= reach;
    ry *= reach;
  }
  const spread = (u / rx) ** 2 + (v / ry) ** 2;
  const k = Math.sqrt(Math.max(0, 1 / spread - 1)) * (!large === !sweep ? -1 : 1);
  const cu = (k * rx * v) / ry;
  const cv = (-k * ry * u) / rx;
  const cx = cos * cu - sin * cv + (x0 + x1) / 2;
  const cy = sin * cu + cos * cv + (y0 + y1) / 2;
  const start = Math.atan2((v - cv) / ry, (u - cu) / rx);
  const end = Math.atan2((-v - cv) / ry, (-u - cu) / rx);
  const around = (angle: number) => ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const [from, length] = sweep ? [start, around(end - start)] : [end, around(start - end)];
  const across = Math.atan2(ry * (c * cos - a * sin), rx * (a * cos + c * sin));
  const down = Math.atan2(ry * (d * cos - b * sin), rx * (b * cos + d * sin));
  const segments = Math.ceil(length / (Math.PI / 16));
  const offsets = [across, across + Math.PI, down, down + Math.PI]
    .map((angle) => around(angle - from))
    .filter((offset) => offset > 1e-12 && offset < length - 1e-12);
  for (let i = 1; i < segments; i++) offsets.push((length * i) / segments);
  offsets.sort((a, b) => (sweep ? a - b : b - a));
  return offsets.map((offset) => {
    const angle = from + offset;
    const along = rx * Math.cos(angle);
    const over = ry * Math.sin(angle);
    return [cx + cos * along - sin * over, cy + sin * along + cos * over];
  });
}

type Box = { x: number; y: number; w: number; h: number };
type FillRule = 'evenodd' | 'nonzero';
type EdgeEnd = { position: number; point: Point; winding: number };

const EMPTY = { x: 0, y: 0, w: 0, h: 0 };
const reversed = (start: Point, end: Point) =>
  start[0] > end[0] || (start[0] === end[0] && start[1] > end[1]);

// Clip readers ask for the same path repeatedly across elements and frames. Bound
// retained path data while reusing both parsing and the fill calculation.
const recentPaths = new Map<
  string,
  { matrix: LinearTransform; rule: FillRule; bounds: Box | undefined }
>();

/** Bounds of the area an SVG path fills, or undefined when its data cannot be read. */
export function pathBounds(
  data: string,
  matrix: LinearTransform = IDENTITY,
  rule: FillRule = 'nonzero',
): Box | undefined {
  const known = recentPaths.get(data);
  if (
    known?.rule === rule &&
    known.matrix.a === matrix.a &&
    known.matrix.b === matrix.b &&
    known.matrix.c === matrix.c &&
    known.matrix.d === matrix.d
  )
    return known.bounds;
  const bounds = measurePath(data, matrix, rule);
  if (data.length <= 4096) {
    recentPaths.delete(data);
    if (recentPaths.size >= 16) recentPaths.delete(recentPaths.keys().next().value!);
    recentPaths.set(data, { matrix: { ...matrix }, rule, bounds });
  }
  return bounds;
}

function measurePath(data: string, matrix: LinearTransform, rule: FillRule): Box | undefined {
  const { a, b, c, d } = matrix;
  const map = ([x, y]: Point): Point => [a * x + c * y, b * x + d * y];
  const lines = new Map<string, EdgeEnd[]>();
  // A segment changes the winding across its line. When coincident edges
  // cancel, only their uncancelled intervals can touch fill. Other crossings
  // affect isolated points and cannot change the bounds of those intervals.
  const edge = (from: Point, to: Point) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    if (dx === 0 && dy === 0) return;
    const axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1;
    const slope = axis === 0 ? dy / dx : dx / dy;
    const intercept = from[1 - axis]! - from[axis] * slope;
    const key = `${axis}:${slope.toPrecision(13)}:${intercept.toPrecision(13)}`;
    const ends = lines.get(key) ?? [];
    ends.push(
      { position: from[axis], point: from, winding: 1 },
      { position: to[axis], point: to, winding: -1 },
    );
    lines.set(key, ends);
  };

  let at: Point = [0, 0];
  let start: Point = at;
  /** The last control point, which a smooth curve mirrors, and the curve it belongs to. */
  let control: Point = at;
  let curve = '';
  const addCurve = (points: Point[], end: Point) => {
    let previous = at;
    for (const point of points) {
      edge(previous, point);
      previous = point;
    }
    edge(previous, end);
  };
  const cubic = (first: Point, second: Point, last: Point) => {
    // Use the same vertices for a contour traversed in either direction.
    const reverse = reversed(at, last);
    const [p0, p1, p2, p3] = reverse ? [last, second, first, at] : [at, first, second, last];
    const from = map(p0);
    const c1 = map(p1);
    const c2 = map(p2);
    const end = map(p3);
    const times = [
      ...turns(from[0], c1[0], c2[0], end[0]),
      ...turns(from[1], c1[1], c2[1], end[1]),
    ];
    for (let i = 1; i < 16; i++) times.push(i / 16);
    times.sort((a, b) => (reverse ? b - a : a - b));
    addCurve(
      times.map((t): Point => {
        const s = 1 - t;
        const on = (i: 0 | 1) =>
          s ** 3 * p0[i] + 3 * s * s * t * p1[i] + 3 * s * t * t * p2[i] + t ** 3 * p3[i];
        return [on(0), on(1)];
      }),
      last,
    );
  };
  const mirrored = (kind: string): Point =>
    curve === kind ? [2 * at[0] - control[0], 2 * at[1] - control[1]] : at;

  for (const [, letter = '', args = ''] of data.matchAll(/([a-z])([^a-df-z]*)/gi)) {
    let command = letter.toUpperCase();
    const relative = letter !== command;
    const numbers = readNumbers(command, args);
    if (!numbers) return undefined;
    if (command === 'Z') {
      edge(at, start);
      at = start;
      curve = '';
      continue;
    }
    const arity = ARITY[command]!;
    for (let i = 0; i < numbers.length; i += arity) {
      const n = numbers.slice(i, i + arity);
      const [ox, oy] = relative ? at : [0, 0];
      const point = (j: number): Point => [n[j]! + ox, n[j + 1]! + oy];
      const end: Point =
        command === 'H'
          ? [n[0]! + ox, at[1]]
          : command === 'V'
            ? [at[0], n[0]! + oy]
            : point(arity - 2);
      if (command === 'M') {
        edge(at, start);
        at = start = end;
        curve = '';
        // Further pairs after a move are lines.
        command = 'L';
        continue;
      }
      if (command === 'C' || command === 'S') {
        const first = command === 'C' ? point(0) : mirrored('cubic');
        control = point(arity - 4);
        cubic(first, control, end);
        curve = 'cubic';
      } else if (command === 'Q' || command === 'T') {
        const c = command === 'Q' ? point(0) : mirrored('quadratic');
        const toward = (p: Point): Point => [
          p[0] + (2 / 3) * (c[0] - p[0]),
          p[1] + (2 / 3) * (c[1] - p[1]),
        ];
        cubic(toward(at), toward(end), end);
        control = c;
        curve = 'quadratic';
      } else {
        if (command === 'A') {
          const reverse = reversed(at, end);
          const flags = n.slice(0, 5);
          if (reverse) flags[4] = flags[4] ? 0 : 1;
          const points = arcPoints(reverse ? end : at, [...flags, ...(reverse ? at : end)], matrix);
          addCurve(reverse ? points.reverse() : points, end);
        } else edge(at, end);
        curve = '';
      }
      at = end;
    }
  }
  edge(at, start);
  if (a * d - b * c === 0) return EMPTY;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const include = (p: Point) => {
    const [x, y] = map(p);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  };
  for (const ends of lines.values()) {
    ends.sort((a, b) => a.position - b.position);
    let winding = 0;
    let previous: EdgeEnd | undefined;
    for (const current of ends) {
      if (
        previous &&
        current.position > previous.position &&
        (rule === 'evenodd' ? winding % 2 !== 0 : winding !== 0)
      ) {
        include(previous.point);
        include(current.point);
      }
      winding += current.winding;
      previous = current;
    }
  }
  return left > right ? EMPTY : { x: left, y: top, w: right - left, h: bottom - top };
}
