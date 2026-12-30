import type { NodeId } from './node.js';
import { trace } from './trace.js';
import type { GroupMember, SizedRoot } from './workspace-sizes.js';

const EPSILON = 1e-6;

interface Extent {
  base: number;
  reach: number;
  variable?: number | undefined;
}

interface Column {
  cap: Extent;
  members: Extent[];
}

interface Row {
  columns: Column[];
  target: number;
  budget: number;
}

/** A column holds its widest member. Upper bounds can use a variable that
 *  bounds every member from above. For a lower bound, that variable is only
 *  a relaxation until a member actually supplies the width. Branch on the
 *  supplier only when that relaxation overstates an attainable ceiling. */
export function fitCeilings(
  groups: readonly {
    columns: GroupMember[][];
    budget: number;
    target: number;
    held: number;
  }[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
  floored: Map<NodeId, number>,
): Map<NodeId, number> {
  // Stable variable order also makes tied solutions independent of seam order.
  const orderedRoots = [...roots].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const total = groups.reduce((sum, { target }) => sum + target, 0);
  let solves = 0;
  let best = floored;
  let score = groups.reduce((sum, { target, held }) => sum + Math.min(target, held), 0);

  // Keep zero-saved roots until the positive ones run out, and keep locked
  // roots until the unlocked ones run out. A later tier must improve the fit.
  for (let tier = 0; tier < 4 && score < total - EPSILON; tier++) {
    const program = new Program();
    const extents = new Map<NodeId, Extent>();
    for (const [id, root] of orderedRoots) {
      const size = floored.get(id)!;
      const priority = Number(root.locked) * 2 + Number(root.savedAtZero);
      const base = priority <= tier ? root.min : size;
      const extent: Extent = { base, reach: base };
      if (priority <= tier && root.max - base > EPSILON) {
        const variable = program.variable(0, -1);
        extent.variable = variable;
        extent.reach = root.max;
        if (Number.isFinite(root.max)) program.limit(root.max - base, [variable, 1]);
        if (size > base) {
          // The secondary objective minimizes distance from the floored
          // sizes: -x + 2 * min(x, the saved distance above the minimum).
          const kept = program.variable(0, 2);
          program.limit(size - base, [kept, 1]);
          program.limit(0, [kept, 1], [variable, -1]);
        }
      }
      extents.set(id, extent);
    }

    let upper = 0;
    const rows: Row[] = groups.map((group) => {
      let possibleWidth = 0;
      const columns = group.columns.map((column): Column => {
        let base = 0;
        let reach = 0;
        const members = column.map(({ id, measured, outside }) => {
          const extent = extents.get(id);
          const member =
            extent && outside === 0
              ? extent
              : {
                  base: (extent?.base ?? measured) + outside,
                  reach: (extent?.reach ?? measured) + outside,
                  variable: extent?.variable,
                };
          base = Math.max(base, member.base);
          reach = Math.max(reach, member.reach);
          return member;
        });
        possibleWidth += reach;
        const possible = members.filter((member) => member.variable !== undefined);
        if (possible.length === 0) {
          const fixed = { base, reach: base };
          return { cap: fixed, members: [fixed] };
        }
        if (
          base === 0 ||
          members.some((member) => member.variable === undefined && member.base === base)
        )
          possible.push({ base, reach: base });
        if (possible.length === 1) return { cap: possible[0]!, members: possible };
        const variable = program.variable();
        for (const member of possible)
          program.limit(base - member.base, [member.variable, 1], [variable, -1]);
        if (Number.isFinite(reach)) program.limit(reach - base, [variable, 1]);
        return { cap: { base, reach, variable }, members: possible };
      });
      const target = Math.min(group.target, possibleWidth);
      upper += target;
      return { columns, budget: group.budget, target };
    });
    if (upper <= score + EPSILON) continue;

    const targets = rows.flatMap(({ budget, target, columns }) => {
      const caps = columns.map(({ cap }) => cap);
      program.limit(budget - baseSum(caps), ...caps.map(({ variable }) => [variable, 1] as const));
      if (target <= EPSILON) return [];
      const achievement = program.variable(1);
      program.limit(target, [achievement, 1]);
      return [{ columns, target, achievement, suppliers: caps }];
    });

    const search = () => {
      const first = program.constraints.length;
      for (const { achievement, suppliers } of targets) {
        program.limit(
          baseSum(suppliers),
          [achievement, 1],
          ...suppliers.map(({ variable }) => [variable, -1] as const),
        );
      }
      solves++;
      const values = program.solve();
      program.constraints.length = first;
      const upper = targets.reduce((sum, { achievement }) => sum + values[achievement]!, 0);
      if (upper <= score + EPSILON) return;

      const read = ({ base, variable }: Extent) =>
        base + (variable === undefined ? 0 : values[variable]!);
      let actual = 0;
      let branch: { column: Column; suppliers: Extent[]; index: number } | undefined;
      for (const { columns, target, achievement, suppliers } of targets) {
        let held = 0;
        let missing: { column: Column; suppliers: Extent[]; index: number } | undefined;
        for (const [index, column] of columns.entries()) {
          const widest = Math.max(...column.members.map(read));
          held += widest;
          if (suppliers[index] === column.cap && read(column.cap) > widest + EPSILON)
            missing = { column, suppliers, index };
        }
        actual += Math.min(held, target);
        if (held + EPSILON < values[achievement]!) branch ??= missing;
      }
      if (actual > score + EPSILON) {
        score = actual;
        best = new Map([...extents].map(([id, extent]) => [id, read(extent)]));
      }
      if (!branch || upper <= score + EPSILON) return;
      const { column, suppliers, index } = branch;
      for (const member of column.members) {
        suppliers[index] = member;
        search();
        if (upper <= score + EPSILON) break;
      }
      suppliers[index] = column.cap;
    };
    search();
  }
  trace('workspace', 'ceiling fit solves', solves);
  return best;
}

const baseSum = (extents: readonly Extent[]) => extents.reduce((sum, { base }) => sum + base, 0);

type Term = readonly [variable: number | undefined, coefficient: number];

/** Linear constraints with a feasible origin. Slack variables start basic.
 *  The two objective rows are optimized lexicographically, so a closer split
 *  can only win when it preserves the amount of room found. */
class Program {
  readonly constraints: { bound: number; terms: Term[] }[] = [];
  private readonly scores: number[] = [];
  private readonly preferences: number[] = [];

  variable(score = 0, preference = 0): number {
    this.preferences.push(preference);
    return this.scores.push(score) - 1;
  }

  limit(bound: number, ...terms: Term[]): void {
    this.constraints.push({ bound, terms });
  }

  solve(): number[] {
    const variables = this.scores.length;
    const end = variables + this.constraints.length;
    const basic = this.constraints.map((_, i) => variables + i);
    const rows = this.constraints.map(({ bound, terms }, i) => {
      const row = new Float64Array(end + 1);
      for (const [id, coefficient] of terms) if (id !== undefined) row[id]! += coefficient;
      row[basic[i]!] = 1;
      row[end] = Math.max(0, bound);
      return row;
    });
    const primary = new Float64Array(end + 1);
    const secondary = new Float64Array(end + 1);
    primary.set(this.scores);
    secondary.set(this.preferences);
    const tableau = [...rows, primary, secondary];

    // Bland's rule for entering and leaving prevents cycles at tied bounds.
    for (;;) {
      const enter = primary.findIndex(
        (value, i) =>
          i < end && (value > EPSILON || (Math.abs(value) <= EPSILON && secondary[i]! > EPSILON)),
      );
      if (enter < 0) break;
      let leave = -1;
      let ratio = Infinity;
      for (const [i, row] of rows.entries()) {
        if (row[enter]! <= EPSILON) continue;
        const next = row[end]! / row[enter]!;
        if (next < ratio - EPSILON || (next <= ratio + EPSILON && basic[i]! < basic[leave]!)) {
          leave = i;
          ratio = next;
        }
      }
      if (leave < 0) break;
      const pivot = rows[leave]!;
      const divisor = pivot[enter]!;
      for (let j = 0; j <= end; j++) pivot[j]! /= divisor;
      for (const row of tableau) {
        if (row === pivot) continue;
        const factor = row[enter]!;
        if (factor === 0) continue;
        for (let j = 0; j <= end; j++) row[j]! -= factor * pivot[j]!;
      }
      basic[leave] = enter;
    }

    const values = new Array<number>(variables).fill(0);
    for (const [i, variable] of basic.entries()) {
      if (variable < variables) values[variable] = Math.max(0, rows[i]![end]!);
    }
    return values;
  }
}
