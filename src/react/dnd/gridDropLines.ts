type TrackList = {
  tracks: string[];
  names: Map<number, string[]>;
  autoRepeat: boolean;
};

/** CSS track lists separate tokens only outside functions and line-name groups. */
function* tokens(value: string): Iterable<string> {
  let start = 0;
  let depth = 0;
  let names = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '[' && !depth) {
      if (start < i) yield value.slice(start, i);
      start = i;
      names = true;
    } else if (char === ']' && names) {
      yield value.slice(start, i + 1);
      start = i + 1;
      names = false;
    } else if (!names && char === '(') depth++;
    else if (!names && char === ')') depth--;
    else if (!names && !depth && char?.trim() === '') {
      if (start < i) yield value.slice(start, i);
      start = i + 1;
    }
  }
  if (start < value.length) yield value.slice(start);
}

export function gridTrackList(value: string): TrackList {
  const tracks: string[] = [];
  const names = new Map<number, string[]>();
  let autoRepeat = false;
  const append = (part: string) => {
    for (const token of tokens(part)) {
      if (token.startsWith('[')) {
        const line = tracks.length;
        const next = [...tokens(token.slice(1, -1))];
        const at = names.get(line);
        if (at) at.push(...next);
        else names.set(line, next);
      } else if (token.startsWith('repeat(')) {
        const comma = token.indexOf(',');
        if (comma < 0) continue;
        const count = Number(token.slice(7, comma));
        if (Number.isInteger(count) && count > 0) {
          for (let i = 0; i < Math.min(count, 1000); i++) append(token.slice(comma + 1, -1));
        } else autoRepeat = true;
      } else if (token !== 'none') tracks.push(token);
    }
  };
  append(value ?? '');
  return { tracks, names, autoRepeat };
}

export type GridLines = {
  explicit: number | undefined;
  minimum: number;
  /** The line names assigned by areas always use explicit grid coordinates. */
  areas: ReadonlyMap<string, readonly [number, number]>;
  names: ReadonlyMap<number, string[]>;
  measuredNames: boolean;
};

export function gridLines(
  used: TrackList,
  authored: string | undefined,
  templateAreas: string,
  rows: boolean,
): GridLines {
  const declared = authored ? gridTrackList(authored) : undefined;
  const areas = new Map<string, [number, number]>();
  let minimum = 0;
  let row = 0;
  for (const match of (templateAreas ?? '').matchAll(/"([^"]*)"/g)) {
    const cells = match[1]?.trim().split(/\s+/) ?? [];
    minimum = rows ? row + 1 : Math.max(minimum, cells.length);
    for (const [column, name] of cells.entries()) {
      if (/^\.+$/.test(name)) continue;
      const line = rows ? row : column;
      const area = areas.get(name);
      if (!area) areas.set(name, [line, line + 1]);
      else area[1] = Math.max(area[1], line + 1);
    }
    row++;
  }
  const count = declared && Math.max(declared.tracks.length, minimum);
  const explicit =
    declared && !declared.autoRepeat && count !== undefined && count <= used.tracks.length
      ? count
      : undefined;
  const measuredNames = !declared || declared.autoRepeat;
  return {
    explicit,
    minimum,
    areas,
    names: measuredNames ? used.names : declared.names,
    measuredNames,
  };
}

export type GridEdge = { span: boolean; ordinal?: number; name?: string };

export function gridEdge(value: string): GridEdge {
  const edge: GridEdge = { span: false };
  for (const token of tokens(value)) {
    if (token === 'span') edge.span = true;
    else if (/^[+-]?\d+$/.test(token)) edge.ordinal = Number(token);
    else if (token !== 'auto') edge.name = token;
  }
  return edge;
}

function namedLine(grid: GridLines, line: number, name: string, offset: number): boolean {
  const suffix = name.endsWith('-start') ? '-start' : name.endsWith('-end') ? '-end' : undefined;
  const area = suffix && grid.areas.get(name.slice(0, -suffix.length));
  if (area && area[suffix === '-start' ? 0 : 1] === line) return true;
  return grid.names.get(line + (grid.measuredNames ? offset : 0))?.includes(name) === true;
}

export function gridEdgeLine(
  edge: GridEdge,
  start: boolean,
  grid: GridLines,
  explicit: number,
  offset: number,
): number | undefined {
  if (edge.span) return undefined;
  const { name, ordinal } = edge;
  if (!name)
    return ordinal === undefined ? undefined : ordinal < 0 ? explicit + 1 + ordinal : ordinal - 1;
  if (ordinal === undefined) {
    for (let line = 0; line <= explicit; line++) {
      if (namedLine(grid, line, name + (start ? '-start' : '-end'), offset)) return line;
    }
  }
  const backwards = (ordinal ?? 1) < 0;
  const step = backwards ? -1 : 1;
  let remaining = Math.abs(ordinal ?? 1);
  for (let line = backwards ? explicit : 0; line >= 0 && line <= explicit; line += step) {
    if (namedLine(grid, line, name, offset) && --remaining === 0) return line;
  }
  // Implicit lines on the search side take the requested name.
  return backwards ? -remaining : explicit + remaining;
}

export function gridSpanLength(
  edge: GridEdge,
  anchor: number,
  direction: number,
  grid: GridLines,
  explicit: number,
  offset: number,
): number {
  const name = edge.name;
  let remaining = edge.span ? (edge.ordinal ?? 1) : 1;
  if (!edge.span || !name) return remaining;
  let length = 0;
  for (let line = anchor + direction; remaining > 0; line += direction) {
    if ((line < 0 && direction < 0) || (line > explicit && direction > 0)) break;
    length++;
    if (line < 0 || line > explicit || namedLine(grid, line, name, offset)) remaining--;
  }
  return length + remaining;
}
