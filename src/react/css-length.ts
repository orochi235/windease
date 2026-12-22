const NUMBER = /[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?/;
const LENGTH = new RegExp(`^(${NUMBER.source})(%|px)?$`);
const TERM = new RegExp(`^\\s*(${NUMBER.source})(%|px)?`);

/** Split at a separator outside every parenthesis. */
function splitOutside(value: string, separates: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const char of value) {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    if (depth === 0 && separates(char)) {
      parts.push(part);
      part = '';
    } else part += char;
  }
  parts.push(part);
  return parts.map((item) => item.trim());
}

/** The space-separated components of a CSS value. */
export const components = (value: string): string[] =>
  splitOutside(value, (char) => /\s/.test(char)).filter(Boolean);

/** The comma-separated items of a CSS value. */
export const listItems = (value: string): string[] => splitOutside(value, (char) => char === ',');

const nearest = (value: number, step: number) => Math.round(value / step) * step;
const ROUNDING: Record<string, (value: number, step: number) => number> = {
  nearest,
  up: (value, step) => Math.ceil(value / step) * step,
  down: (value, step) => Math.floor(value / step) * step,
  'to-zero': (value, step) => Math.trunc(value / step) * step,
};

const MATH: Record<string, (...values: number[]) => number> = {
  calc: (value = Number.NaN) => value,
  min: Math.min,
  max: Math.max,
  clamp: (low = Number.NaN, value = Number.NaN, high = Number.NaN) =>
    Math.max(low, Math.min(value, high)),
  abs: Math.abs,
  sign: Math.sign,
  hypot: Math.hypot,
  round: (value = Number.NaN, step = 1) => nearest(value, Math.abs(step)),
  mod: (value = Number.NaN, by = Number.NaN) => value - by * Math.floor(value / by),
  rem: (value = Number.NaN, by = Number.NaN) => value % by,
};

/** Evaluate a computed math function, whose percentages are of `span`. */
function evaluate(expression: string, span: number): number {
  let rest = expression;
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const match = pattern.exec(rest);
    if (match) rest = rest.slice(match[0].length);
    return match;
  };
  const factor = (): number => {
    const term = take(TERM);
    if (term) return Number(term[1]) * (term[2] === '%' ? span / 100 : 1);
    const open = take(/^\s*([a-z][a-z-]*)?\(/);
    if (!open) return Number.NaN;
    const name = open[1] ?? 'calc';
    const strategy = name === 'round' ? take(/^\s*(nearest|up|down|to-zero)\s*,/)?.[1] : undefined;
    const values = [sum()];
    while (take(/^\s*,/)) values.push(sum());
    if (!take(/^\s*\)/)) return Number.NaN;
    if (strategy) return ROUNDING[strategy]!(values[0]!, Math.abs(values[1] ?? 1));
    return Object.hasOwn(MATH, name) ? MATH[name]!(...values) : Number.NaN;
  };
  const product = (): number => {
    let value = factor();
    for (let op = take(/^\s*([*/])/); op; op = take(/^\s*([*/])/)) {
      value = op[1] === '*' ? value * factor() : value / factor();
    }
    return value;
  };
  const sum = (): number => {
    let value = product();
    for (let op = take(/^\s+([-+])\s/); op; op = take(/^\s+([-+])\s/)) {
      value += op[1] === '-' ? -product() : product();
    }
    return value;
  };
  const value = factor();
  return rest.trim() ? Number.NaN : value;
}

/** A computed CSS `<length-percentage>` in pixels, or NaN when it cannot be read. */
export function cssLength(value: string, span: number): number {
  const match = LENGTH.exec(value);
  if (match) return Number(match[1]) * (match[2] === '%' ? span / 100 : 1);
  return evaluate(value, span);
}
