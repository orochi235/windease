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

type Box = { x: number; y: number; w: number; h: number };
type FillRule = 'evenodd' | 'nonzero';
type EdgeEnd = { position: number; winding: number };

const EMPTY = { x: 0, y: 0, w: 0, h: 0 };
const TAU = 2 * Math.PI;
const roundoff = (scale: number) => 64 * Number.EPSILON * scale;
const magnitude = ([x, y]: Point) => Math.max(Math.abs(x), Math.abs(y));
const around = (angle: number, period = TAU) => ((angle % period) + period) % period;
const difference = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const distance = (a: Point, b: Point) => magnitude(difference(a, b));

type Polynomial = [Point, Point, Point, Point];
type PolynomialSegment = { power: Polynomial; degree: 1 | 2 | 3; error: number };
type Ellipse = { center: Point; rx: number; ry: number; turn: number };
type ArcSegment = { ellipse: Ellipse; start: Point; end: Point; sweep: boolean; error: number };

function lineSegment(from: Point, to: Point): PolynomialSegment | undefined {
  const delta = difference(to, from);
  if (delta[0] === 0 && delta[1] === 0) return undefined;
  return {
    power: [from, delta, [0, 0], [0, 0]],
    degree: 1,
    error: roundoff(Math.max(magnitude(from), magnitude(to), magnitude(delta))),
  };
}

function bezierSegment(p0: Point, p1: Point, p2: Point, p3: Point): PolynomialSegment | undefined {
  const a = difference(p1, p0);
  const b = difference(p2, p1);
  const c = difference(p3, p2);
  const cross = ([x, y]: Point, [u, v]: Point) => x * v - y * u;
  const error = roundoff(Math.max(magnitude(p0), magnitude(p1), magnitude(p2), magnitude(p3)));
  const guide = [a, b, c].reduce((long, v) => (magnitude(v) > magnitude(long) ? v : long));
  if ([a, b, c].every((v) => Math.abs(cross(guide, v)) <= magnitude(guide) * error))
    return lineSegment(p0, p3);
  const power: Polynomial = [
    p0,
    [3 * a[0], 3 * a[1]],
    [3 * (b[0] - a[0]), 3 * (b[1] - a[1])],
    [c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1]],
  ];
  if (magnitude(power[3]) > error) return { power, degree: 3, error };
  power[3] = [0, 0];
  return { power, degree: 2, error };
}

function polynomialAt(p: Polynomial, t: number): Point {
  const axis = (i: 0 | 1) => ((p[3][i] * t + p[2][i]) * t + p[1][i]) * t + p[0][i];
  return [axis(0), axis(1)];
}

function polynomialSlope(p: Polynomial, t: number): Point {
  const axis = (i: 0 | 1) => (3 * p[3][i] * t + 2 * p[2][i]) * t + p[1][i];
  return [axis(0), axis(1)];
}

/** Locate a segment on the same polynomial under an affine parameter change. */
function polynomialInterval(
  carrier: PolynomialSegment,
  segment: PolynomialSegment,
): [number, number] | undefined {
  const { degree, power: p } = carrier;
  if (degree !== segment.degree) return undefined;
  const q = segment.power;
  const axis = Math.abs(p[degree][0]) >= Math.abs(p[degree][1]) ? 0 : 1;
  const ratio = q[degree][axis] / p[degree][axis];
  const error = Math.max(carrier.error, segment.error);
  const tryScale = (scale: number): [number, number] | undefined => {
    if (!scale) return undefined;
    const start =
      (q[degree - 1]![axis] / scale ** (degree - 1) - p[degree - 1]![axis]) /
      (degree * p[degree][axis]);
    const end = start + scale;
    if (
      distance(polynomialAt(p, start), q[0]) > error ||
      distance(polynomialAt(p, end), polynomialAt(q, 1)) > error
    )
      return undefined;
    if (degree > 1) {
      // Positions and first derivatives at both ends determine a cubic. This
      // also rejects curves that only meet or happen to cross.
      for (const t of [0, 1]) {
        const [x, y] = polynomialSlope(p, t === 0 ? start : end);
        if (distance([x * scale, y * scale], polynomialSlope(q, t)) > error) return undefined;
      }
    }
    return [start, end];
  };
  if (degree === 1) return tryScale(ratio);
  if (degree === 3) return tryScale(Math.cbrt(ratio));
  const scale = Math.sqrt(ratio);
  return tryScale(scale) ?? tryScale(-scale);
}

/** Convert SVG endpoint arcs to an ellipse with a canonical positive major axis. */
function arcSegment(start: Point, end: Point, numbers: readonly number[]): ArcSegment | undefined {
  const [rawX = 0, rawY = 0, rotation = 0, large = 0, sweep = 0] = numbers;
  let rx = Math.abs(rawX);
  let ry = Math.abs(rawY);
  if (rx === 0 || ry === 0 || distance(start, end) === 0) return undefined;
  const [x0, y0] = start;
  const [x1, y1] = end;
  let turn = ((rotation % 360) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const dx = (x0 - x1) / 2;
  const dy = (y0 - y1) / 2;
  const u = cos * dx + sin * dy;
  const v = cos * dy - sin * dx;
  const reach = Math.hypot(u / rx, v / ry);
  if (reach > 1) {
    rx *= reach;
    ry *= reach;
  }
  const k =
    reach >= 1 - 4 * Number.EPSILON
      ? 0
      : Math.sqrt(1 / (reach * reach) - 1) * (!large === !sweep ? -1 : 1);
  const cu = (k * rx * v) / ry;
  const cv = (-k * ry * u) / rx;
  const center: Point = [cos * cu - sin * cv + (x0 + x1) / 2, sin * cu + cos * cv + (y0 + y1) / 2];
  if (rx < ry) {
    [rx, ry] = [ry, rx];
    turn += Math.PI / 2;
  }
  turn = rx === ry ? 0 : around(turn, Math.PI);
  const error = roundoff(Math.max(magnitude(start), magnitude(end), magnitude(center), rx));
  return { ellipse: { center, rx, ry, turn }, start, end, sweep: sweep === 1, error };
}

function ellipseAngle(ellipse: Ellipse, point: Point): number {
  const [x, y] = difference(point, ellipse.center);
  const cos = Math.cos(ellipse.turn);
  const sin = Math.sin(ellipse.turn);
  return around(Math.atan2((cos * y - sin * x) / ellipse.ry, (cos * x + sin * y) / ellipse.rx));
}

function ellipsePoint({ center, rx, ry, turn }: Ellipse, t: number): Point {
  const x = rx * Math.cos(t);
  const y = ry * Math.sin(t);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return [center[0] + cos * x - sin * y, center[1] + sin * x + cos * y];
}

function sameEllipse(a: ArcSegment, b: ArcSegment): boolean {
  const p = a.ellipse;
  const q = b.ellipse;
  const error = Math.max(a.error, b.error);
  const angle = Math.abs(p.turn - q.turn);
  return (
    distance(p.center, q.center) <= error &&
    Math.abs(p.rx - q.rx) <= error &&
    Math.abs(p.ry - q.ry) <= error &&
    Math.min(angle, Math.PI - angle) * (p.rx - p.ry) <= error
  );
}

function addInterval(ends: EdgeEnd[], from: number, to: number): void {
  ends.push({ position: from, winding: 1 }, { position: to, winding: -1 });
}

/** Visit only the parts of a carrier that still have a winding jump. */
function filledIntervals(
  ends: EdgeEnd[],
  rule: FillRule,
  error: number,
  include: (from: number, to: number) => void,
): void {
  ends.sort((a, b) => a.position - b.position);
  let winding = 0;
  let from = ends[0]!.position;
  for (const { position, winding: delta } of ends) {
    if (position > from + error) {
      if (rule === 'evenodd' ? winding % 2 !== 0 : winding !== 0) include(from, position);
      from = position;
    }
    winding += delta;
  }
}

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
  const polynomials: PolynomialSegment[] = [];
  const arcs: ArcSegment[] = [];
  const edge = (from: Point, to: Point) => {
    const line = lineSegment(from, to);
    if (line) polynomials.push(line);
  };
  let at: Point = [0, 0];
  let start: Point = at;
  /** The last control point, which a smooth curve mirrors, and the curve it belongs to. */
  let control: Point = at;
  let curve = '';
  const cubic = (first: Point, second: Point, last: Point) => {
    const segment = bezierSegment(at, first, second, last);
    if (segment) polynomials.push(segment);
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
          const arc = arcSegment(at, end, n);
          if (arc) arcs.push(arc);
          else edge(at, end);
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
  const curves: { segment: PolynomialSegment; ends: EdgeEnd[]; error: number }[] = [];
  // Establish the parameter frame on the largest segment. Matches are then
  // generally contractions, even when a path uses very short subdivisions.
  const degreeScale = (s: PolynomialSegment) => magnitude(s.power[s.degree]);
  polynomials.sort((a, b) => degreeScale(b) - degreeScale(a));
  for (const segment of polynomials) {
    let matched = false;
    for (const carrier of curves) {
      const interval = polynomialInterval(carrier.segment, segment);
      if (!interval) continue;
      addInterval(carrier.ends, ...interval);
      carrier.error = Math.max(carrier.error, segment.error);
      matched = true;
      break;
    }
    if (!matched) {
      const ends: EdgeEnd[] = [];
      addInterval(ends, 0, 1);
      curves.push({ segment, ends, error: segment.error });
    }
  }
  for (const { segment, ends, error } of curves) {
    const p = segment.power;
    const projected = p.map(map);
    const extrema: number[] = [];
    for (const axis of [0, 1] as const) {
      const a = 3 * projected[3]![axis];
      const b = 2 * projected[2]![axis];
      const c = projected[1]![axis];
      if (a === 0) {
        if (b !== 0) extrema.push(-c / b);
      } else {
        const root = Math.sqrt(b * b - 4 * a * c);
        const q = -0.5 * (b + (b < 0 ? -root : root));
        extrema.push(q / a, c / q);
      }
    }
    const travel = Math.max(magnitude(p[1]), magnitude(p[2]), magnitude(p[3]));
    filledIntervals(ends, rule, error / travel, (from, to) => {
      include(polynomialAt(p, from));
      include(polynomialAt(p, to));
      for (const t of extrema) if (t > from && t < to) include(polynomialAt(p, t));
    });
  }

  const ellipses: { segment: ArcSegment; ends: EdgeEnd[]; error: number }[] = [];
  for (const segment of arcs) {
    let carrier = ellipses.find(({ segment: original }) => sameEllipse(original, segment));
    if (!carrier) {
      carrier = { segment, ends: [], error: segment.error };
      ellipses.push(carrier);
    }
    const { ellipse } = carrier.segment;
    const start = ellipseAngle(ellipse, segment.sweep ? segment.start : segment.end);
    const end = ellipseAngle(ellipse, segment.sweep ? segment.end : segment.start);
    const add = segment.sweep
      ? addInterval
      : (ends: EdgeEnd[], a: number, b: number) => addInterval(ends, b, a);
    if (end < start) {
      add(carrier.ends, start, TAU);
      add(carrier.ends, 0, end);
    } else add(carrier.ends, start, end);
    carrier.error = Math.max(carrier.error, segment.error);
  }
  for (const {
    segment: { ellipse },
    ends,
    error,
  } of ellipses) {
    const { rx, ry, turn } = ellipse;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const across = Math.atan2(ry * (c * cos - a * sin), rx * (a * cos + c * sin));
    const down = Math.atan2(ry * (d * cos - b * sin), rx * (b * cos + d * sin));
    const extrema = [across, across + Math.PI, down, down + Math.PI].map((t) => around(t));
    filledIntervals(ends, rule, error / ry, (from, to) => {
      include(ellipsePoint(ellipse, from));
      include(ellipsePoint(ellipse, to));
      for (const t of extrema) if (t > from && t < to) include(ellipsePoint(ellipse, t));
    });
  }
  return left > right ? EMPTY : { x: left, y: top, w: right - left, h: bottom - top };
}
