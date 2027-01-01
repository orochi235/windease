const NUMBER = /[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?/;
const LENGTH = new RegExp(`^(${NUMBER.source})(%|px)?$`);
const TERM = new RegExp(`^\\s*(${NUMBER.source})(%|px|deg|grad|rad|turn)?`);
const CONSTANT = /^\s*([-+]?)(pi|e|infinity|nan)(?![\w-]|\()/i;

/** What one of a unit is worth, in pixels or radians. A percentage depends on its span. */
const UNITS: Record<string, number> = {
  px: 1,
  deg: Math.PI / 180,
  grad: Math.PI / 200,
  rad: 1,
  turn: 2 * Math.PI,
};
const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  infinity: Number.POSITIVE_INFINITY,
  nan: Number.NaN,
};

// Quoted strings, comments and escapes are opaque to CSS value readers.
const OPAQUE = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]/;
const opaqueAt = new RegExp(OPAQUE.source, 'y');
const CSS_ESCAPE = /\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\da-f\n\f\r])/;
const NAME_START = `(?:[a-z_\\u0080-\\uffff]|${CSS_ESCAPE.source})`;
const NAME_CHAR = `(?:[\\w\\u0080-\\uffff-]|${CSS_ESCAPE.source})`;
const IDENT = `(?:-?${NAME_START}|--)${NAME_CHAR}*`;
const DIMENSIONS = new RegExp(
  `url\\((?:${OPAQUE.source}|[^)"'\\\\])*\\)|(${NUMBER.source})(${IDENT})?|${IDENT}|${OPAQUE.source}`,
  'gi',
);

/** Rewrite dimensions while leaving strings, comments, URLs and identifiers alone. */
export function replaceDimensions(
  value: string,
  replace: (amount: number, unit: string, token: string) => string,
): string {
  return value.replace(DIMENSIONS, (token, amount, unit) =>
    unit && /^[a-z]+$/i.test(unit) ? replace(Number(amount), unit.toLowerCase(), token) : token,
  );
}

/** Split at a separator outside every parenthesis. */
function splitOutside(value: string, separates: (char: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (let i = 0; i < value.length; i++) {
    let char = value[i]!;
    if (char === '/' || char === '"' || char === "'" || char === '\\') {
      opaqueAt.lastIndex = i;
      const opaque = opaqueAt.exec(value)?.[0];
      if (opaque) {
        i += opaque.length - 1;
        if (!opaque.startsWith('/*')) {
          part += opaque;
          continue;
        }
        char = ' ';
      }
    }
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

/** Transform arguments may use commas or spaces. */
export const transformArguments = (value: string): string[] =>
  splitOutside(value, (char) => /[,\s]/.test(char)).filter(Boolean);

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
  // An angle is held in radians, which is also what a plain number means here.
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  pow: Math.pow,
  sqrt: Math.sqrt,
  log: (value = Number.NaN, base = Math.E) =>
    base === Math.E ? Math.log(value) : Math.log(value) / Math.log(base),
  exp: Math.exp,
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
    if (term) return Number(term[1]) * (term[2] === '%' ? span / 100 : (UNITS[term[2]!] ?? 1));
    const constant = take(CONSTANT);
    if (constant) {
      return (constant[1] === '-' ? -1 : 1) * CONSTANTS[constant[2]!.toLowerCase()]!;
    }
    const sign = take(/^\s*([-+])(?=\s*[a-z(+-])/i);
    if (sign) return sign[1] === '-' ? -factor() : factor();
    const open = take(/^\s*([a-z][a-z\d-]*)?\(/);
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
  // An angle or a constant is no length by itself.
  return value.includes('(') ? evaluate(value, span) : Number.NaN;
}
