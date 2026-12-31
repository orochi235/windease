/** Split a computed CSS value without separating the arguments of nested functions. */
export function cssParts(value: string, separator = /\s/): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i]!;
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (depth === 0 && separator.test(char)) {
      if (i > start) parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  if (start < value.length) parts.push(value.slice(start));
  return parts;
}

/** Resolve a computed length-percentage. Computed lengths have already been converted to px. */
export function cssLength(value: string, reference: number): number | undefined {
  if (value.endsWith('px')) {
    const length = Number(value.slice(0, -2));
    return Number.isFinite(length) ? length : undefined;
  }
  if (value.endsWith('%')) {
    const percent = Number(value.slice(0, -1));
    return Number.isFinite(percent) ? (percent / 100) * reference : undefined;
  }
  if (value === '0') return 0;
  if (!value.includes('(')) return undefined;

  const tokens =
    value.match(/[a-z][a-z-]*(?=\()|(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?(?:px|%)?|\S/gi) ?? [];
  let cursor = 0;
  const take = (token: string) => {
    if (tokens[cursor] !== token) return false;
    cursor++;
    return true;
  };
  const atom = (): number => {
    if (take('-')) return -atom();
    if (take('+')) return atom();
    const token = tokens[cursor++];
    if (token === '(' || token === 'calc') {
      if (token === 'calc' && !take('(')) return NaN;
      const result = sum();
      return take(')') ? result : NaN;
    }
    if (token === 'min' || token === 'max' || token === 'clamp') {
      if (!take('(')) return NaN;
      const args = [sum()];
      while (take(',')) args.push(sum());
      if (!take(')')) return NaN;
      if (token === 'min') return Math.min(...args);
      if (token === 'max') return Math.max(...args);
      const [min, preferred, max] = args;
      return args.length === 3 ? Math.max(min!, Math.min(preferred!, max!)) : NaN;
    }
    return token?.endsWith('%')
      ? (Number(token.slice(0, -1)) / 100) * reference
      : Number(token?.replace(/px$/, ''));
  };
  const product = () => {
    let result = atom();
    for (;;) {
      if (take('*')) result *= atom();
      else if (take('/')) result /= atom();
      else return result;
    }
  };
  const sum = () => {
    let result = product();
    for (;;) {
      if (take('+')) result += product();
      else if (take('-')) result -= product();
      else return result;
    }
  };
  const result = sum();
  return cursor === tokens.length && Number.isFinite(result) ? result : undefined;
}
