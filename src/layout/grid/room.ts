/**
 * An upper bound on how many cells a set of blocks can cover on a grid that
 * already has cells taken, cheap enough to ask once per span a reach probe
 * would otherwise repack for.
 *
 * Inside one row, the blocks sharing a free run have widths summing to at most
 * the run's length, so the run holds no more than the largest sum of block
 * widths that fits it. Summed over every run of every row that bounds the area
 * the blocks cover; columns and heights give a second bound the same way.
 */
export interface GridRoom {
  /** Whether the blocks could still cover `need` cells with one more block
   *  taken at `col, row`, which must lie on free cells. */
  admits(col: number, row: number, w: number, h: number, need: number): boolean;
}

type FillLength = (length: number) => number;

/** Share the exact prefix for each set of lengths across one reach calculation. */
export function createGridFillCache() {
  const prefixes = new Map<string, number[]>();
  return (sizes: ReadonlySet<number>, limit: number): FillLength => {
    const ascending = [...sizes].sort((a, b) => a - b);
    if (ascending.length === 0) return () => 0;
    if (ascending[0] === 1) return (length) => length;
    const key = ascending.join(',');
    let values = prefixes.get(key);
    if (!values) {
      values = [0];
      prefixes.set(key, values);
    }
    const fill = values;
    for (let length = fill.length; length <= limit; length++) {
      let best = fill[length - 1] ?? 0;
      for (const size of ascending) {
        if (size > length || best === length) break;
        best = Math.max(best, size + (fill[length - size] ?? 0));
      }
      fill.push(best);
    }
    // A run's whole length is a conservative bound beyond the exact prefix.
    return (length) => (length > limit ? length : (fill[length] ?? 0));
  };
}

export function gridRoom(
  free: (col: number, row: number) => boolean,
  cols: number,
  rows: number,
  spans: Iterable<{ cols: number; rows: number }>,
  occupiedRows = rows,
  fillFor = createGridFillCache(),
): GridRoom {
  const widths = new Set<number>();
  const heights = new Set<number>();
  let tallest = 0;
  for (const span of spans) {
    widths.add(span.cols);
    heights.add(span.rows);
    tallest = Math.max(tallest, span.rows);
  }
  const fillW = fillFor(widths, cols);
  // This prefix covers every occupied row plus the tallest candidate. Runs
  // extending far into the empty tail need only retain a safe upper bound.
  const fillH = fillFor(heights, Math.min(rows, occupiedRows + tallest));

  // Each line's free runs as flat [start, end) pairs.
  const rowRuns: number[][] = [];
  const colRuns: number[][] = Array.from({ length: cols }, () => []);
  const colStart = new Array<number>(cols).fill(0);
  let rowTotal = (rows - occupiedRows) * fillW(cols);
  let colTotal = 0;
  for (let r = 0; r < occupiedRows; r++) {
    const runs: number[] = [];
    let start = -1;
    for (let c = 0; c < cols; c++) {
      if (free(c, r)) {
        if (start < 0) start = c;
        continue;
      }
      if (start >= 0) {
        runs.push(start, c);
        rowTotal += fillW(c - start);
        start = -1;
      }
      const top = colStart[c] as number;
      if (top < r) {
        (colRuns[c] as number[]).push(top, r);
        colTotal += fillH(r - top);
      }
      colStart[c] = r + 1;
    }
    if (start >= 0) {
      runs.push(start, cols);
      rowTotal += fillW(cols - start);
    }
    rowRuns.push(runs);
  }
  for (let c = 0; c < cols; c++) {
    const top = colStart[c] as number;
    if (top < rows) {
      (colRuns[c] as number[]).push(top, rows);
      colTotal += fillH(rows - top);
    }
  }

  const emptyRow = [0, cols];

  return {
    admits(col, row, w, h, need) {
      let byRows = rowTotal;
      const end = row + h;
      const occupiedEnd = Math.min(occupiedRows, end);
      for (let r = row; r < occupiedEnd; r++) {
        byRows -= loss(rowRuns[r] ?? emptyRow, col, col + w, fillW);
      }
      const emptyCount = end - Math.max(row, occupiedEnd);
      if (emptyCount > 0) byRows -= emptyCount * loss(emptyRow, col, col + w, fillW);
      if (byRows < need) return false;
      let byCols = colTotal;
      for (let c = col; c < col + w; c++)
        byCols -= loss(colRuns[c] as number[], row, row + h, fillH);
      return byCols >= need;
    },
  };
}

/** What a run loses when `[a, b)` inside it is taken. An empty block, which
 *  an off-grid cell's clamped span can be, takes nothing. */
function loss(runs: number[], a: number, b: number, fill: FillLength): number {
  if (b <= a) return 0;
  for (let i = 0; i < runs.length; i += 2) {
    const s = runs[i] as number;
    const e = runs[i + 1] as number;
    if (s <= a && b <= e) {
      return fill(e - s) - fill(a - s) - fill(e - b);
    }
  }
  return 0;
}
