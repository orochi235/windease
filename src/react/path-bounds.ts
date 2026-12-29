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

/** The farthest points of an SVG elliptical arc between its ends. */
function arcExtremes(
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
  return [across, across + Math.PI, down, down + Math.PI]
    .filter((angle) => around(angle - from) <= length)
    .map((angle) => {
      const along = rx * Math.cos(angle);
      const over = ry * Math.sin(angle);
      return [cx + cos * along - sin * over, cy + sin * along + cos * over];
    });
}

const NOWHERE = [Infinity, Infinity, -Infinity, -Infinity] as const;

/** Bounds of the area an SVG path fills, or undefined when its data cannot be read. */
export function pathBounds(
  data: string,
  matrix: LinearTransform = IDENTITY,
): { x: number; y: number; w: number; h: number } | undefined {
  const { a, b, c, d } = matrix;
  const map = ([x, y]: Point): Point => [a * x + c * y, b * x + d * y];
  let [left, top, right, bottom] = NOWHERE;
  /** The subpath being read. One with no width or no height fills nothing. */
  let [subLeft, subTop, subRight, subBottom] = NOWHERE;
  const add = ([x, y]: Point) => {
    subLeft = Math.min(subLeft, x);
    subTop = Math.min(subTop, y);
    subRight = Math.max(subRight, x);
    subBottom = Math.max(subBottom, y);
  };
  const endSubpath = () => {
    if (subRight > subLeft && subBottom > subTop) {
      left = Math.min(left, subLeft);
      top = Math.min(top, subTop);
      right = Math.max(right, subRight);
      bottom = Math.max(bottom, subBottom);
    }
    [subLeft, subTop, subRight, subBottom] = NOWHERE;
  };
  let at: Point = [0, 0];
  let start: Point = at;
  /** The last control point, which a smooth curve mirrors, and the curve it belongs to. */
  let control: Point = at;
  let curve = '';
  const cubic = (first: Point, second: Point, last: Point) => {
    const from = map(at);
    const c1 = map(first);
    const c2 = map(second);
    const end = map(last);
    for (const axis of [0, 1] as const) {
      for (const t of turns(from[axis], c1[axis], c2[axis], end[axis])) {
        const s = 1 - t;
        const on = (i: 0 | 1) =>
          s ** 3 * from[i] + 3 * s * s * t * c1[i] + 3 * s * t * t * c2[i] + t ** 3 * end[i];
        add([on(0), on(1)]);
      }
    }
  };
  const mirrored = (kind: string): Point =>
    curve === kind ? [2 * at[0] - control[0], 2 * at[1] - control[1]] : at;

  for (const [, letter = '', args = ''] of data.matchAll(/([a-z])([^a-df-z]*)/gi)) {
    let command = letter.toUpperCase();
    const relative = letter !== command;
    const numbers = readNumbers(command, args);
    if (!numbers) return undefined;
    if (command === 'Z') {
      endSubpath();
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
        endSubpath();
        at = start = end;
        curve = '';
        // Further pairs after a move are lines.
        command = 'L';
        continue;
      }
      add(map(at));
      add(map(end));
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
        if (command === 'A')
          for (const extreme of arcExtremes(at, [...n.slice(0, 5), ...end], matrix))
            add(map(extreme));
        curve = '';
      }
      at = end;
    }
  }
  endSubpath();
  // A path that fills nothing clips everything away.
  return left > right
    ? { x: 0, y: 0, w: 0, h: 0 }
    : { x: left, y: top, w: right - left, h: bottom - top };
}
