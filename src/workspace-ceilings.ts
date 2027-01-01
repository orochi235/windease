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

interface CeilingRow {
  columns: GroupMember[][];
  budget: number;
  target: number;
  held: number;
}

/** A column holds its widest member. Upper bounds can use a variable that
 *  bounds every member from above. For a lower bound, that variable is only
 *  a relaxation until a member actually supplies the width. Branch on the
 *  supplier only when that relaxation overstates an attainable ceiling. */
export function fitCeilings(
  groups: readonly CeilingRow[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
  floored: Map<NodeId, number>,
): Map<NodeId, number> {
  return solveCeilingRows(groups, roots, floored, true);
}

function solveCeilingRows(
  groups: readonly CeilingRow[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
  floored: Map<NodeId, number>,
  preserveLocks: boolean,
): Map<NodeId, number> {
  const geometry = new Map<NodeId, GroupMember>();
  const byPosition = (a: GroupMember, b: GroupMember) =>
    a.start - b.start || a.along - b.along || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const { columns } of groups)
    for (const column of columns)
      for (const member of column) {
        const previous = geometry.get(member.id);
        if (!previous || byPosition(member, previous) < 0) geometry.set(member.id, member);
      }
  const orderedRoots = [...geometry.values()].sort(byPosition).flatMap(({ id }) => {
    const root = roots.get(id);
    return root ? [{ id, root }] : [];
  });
  let solves = 0;
  let best = floored;
  let score = groups.reduce((sum, { target, held }) => sum + Math.min(target, held), 0);
  const program = new Program();
  const extents = new Map<NodeId, Extent>();
  const changes: {
    id: NodeId;
    terms: Term[];
    initial: number;
    weight: number;
    priority: number;
  }[] = [];
  for (const { id, root } of orderedRoots) {
    const size = floored.get(id)!;
    const base = root.min;
    const extent: Extent = { base, reach: base };
    if (root.max - base > EPSILON) {
      const priority = root.locked ? (root.savedAtZero ? 1 : 2) : root.savedAtZero ? 3 : 4;
      const variable = program.variable(0, priority, -1);
      extent.variable = variable;
      extent.reach = root.max;
      if (Number.isFinite(root.max)) program.limit(root.max - base, [variable, 1]);
      const terms: Term[] = [[variable, 1]];
      const initial = size - base;
      if (initial > 0) {
        const kept = program.variable(0, priority, priority === 3 ? 1 : 2);
        program.limit(initial, [kept, 1]);
        program.limit(0, [kept, 1], [variable, -1]);
        terms.push([kept, -2]);
      }
      changes.push({ id, terms, initial, weight: size > EPSILON ? size : 1, priority });
    }
    extents.set(id, extent);
  }

  // Each column can spend at most the row's budget after all other columns
  // take their minimum footprints. These bases do not depend on the reaches.
  for (const { columns, budget } of groups) {
    const bases = columns.map((column) =>
      column.reduce(
        (base, { id, measured, outside }) =>
          Math.max(base, (extents.get(id)?.base ?? measured) + outside),
        0,
      ),
    );
    const minimum = bases.reduce((sum, base) => sum + base, 0);
    for (const [index, column] of columns.entries()) {
      const available = budget - minimum + bases[index]!;
      for (const { id, outside } of column) {
        const extent = extents.get(id);
        if (extent)
          extent.reach = Math.max(extent.base, Math.min(extent.reach, available - outside));
      }
    }
  }

  let upper = 0;
  const rows: Row[] = groups.map((group) => {
    let possibleWidth = 0;
    const columns = group.columns.map((column): Column => {
      let base = 0;
      let reach = 0;
      const members = [...column]
        .sort((a, b) => {
          const room = (member: GroupMember) =>
            (roots.get(member.id)?.max ?? member.measured) -
            (floored.get(member.id) ?? member.measured);
          return (
            Number(room(b) > EPSILON) - Number(room(a) > EPSILON) ||
            (floored.get(b.id) ?? b.measured) +
              b.outside -
              (floored.get(a.id) ?? a.measured) -
              a.outside ||
            byPosition(a, b)
          );
        })
        .map(({ id, measured, outside }) => {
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
  if (upper <= score + EPSILON) {
    trace('workspace', 'ceiling fit solves', solves);
    return best;
  }

  const targets = rows.flatMap(({ budget, target, columns }) => {
    const caps = columns.map(({ cap }) => cap);
    program.limit(budget - baseSum(caps), ...caps.map(({ variable }) => [variable, 1] as const));
    if (target <= EPSILON) return [];
    // Shift the achievement variable so even the lowest supplier combination
    // has a feasible origin. A negative footprint still reduces its coverage.
    const shift = -columns.reduce(
      (sum, { members }) => sum + members.reduce((base, member) => Math.min(base, member.base), 0),
      0,
    );
    const achievement = program.variable(1);
    program.limit(target + shift, [achievement, 1]);
    return [{ columns, target, achievement, shift, suppliers: caps }];
  });

  const withSuppliers = () => {
    for (const { achievement, shift, suppliers } of targets) {
      program.limit(
        baseSum(suppliers) + shift,
        [achievement, 1],
        ...suppliers.map(({ variable }) => [variable, -1] as const),
      );
    }
  };
  const solve = () => {
    solves++;
    return program.solve();
  };
  const read = (values: number[], { base, variable }: Extent) =>
    base + (variable === undefined ? 0 : values[variable]!);
  const sizesOf = (values: number[]) => {
    const sizes = new Map(floored);
    for (const [id, extent] of extents) sizes.set(id, read(values, extent));
    return sizes;
  };
  let chosen: Extent[][] | undefined;
  const search = () => {
    const first = program.constraints.length;
    withSuppliers();
    const values = solve();
    program.constraints.length = first;
    const upper = targets.reduce(
      (sum, { achievement, shift }) => sum + values[achievement]! - shift,
      0,
    );
    if (upper <= score + EPSILON) return;

    let actual = 0;
    let branch: { column: Column; suppliers: Extent[]; index: number } | undefined;
    const actualSuppliers: Extent[][] = [];
    for (const { columns, target, achievement, shift, suppliers } of targets) {
      const row: Extent[] = [];
      actualSuppliers.push(row);
      let held = 0;
      let missing: { column: Column; suppliers: Extent[]; index: number } | undefined;
      for (const [index, column] of columns.entries()) {
        let supplier = column.members[0]!;
        for (const member of column.members)
          if (read(values, member) > read(values, supplier) + EPSILON) supplier = member;
        row.push(supplier);
        const widest = read(values, supplier);
        held += widest;
        if (suppliers[index] === column.cap && read(values, column.cap) > widest + EPSILON)
          missing = { column, suppliers, index };
      }
      actual += Math.min(held, target);
      if (held + EPSILON < values[achievement]! - shift) branch ??= missing;
    }
    if (actual > score + EPSILON) {
      score = actual;
      best = sizesOf(values);
      chosen = actualSuppliers;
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
  if (
    chosen &&
    preserveLocks &&
    groups.some(({ columns }) => columns.some((column) => column.length > 1))
  ) {
    const locked = orderedRoots.filter(({ root }) => root.locked && root.max > root.min);
    if (locked.some(({ id }) => Math.abs(best.get(id)! - floored.get(id)!) > EPSILON)) {
      const coverage = (sizes: ReadonlyMap<NodeId, number>) =>
        groups.reduce(
          (sum, { columns, target }) =>
            sum +
            Math.min(
              target,
              columns.reduce(
                (width, column) =>
                  width +
                  column.reduce(
                    (extent, { id, measured, outside }) =>
                      Math.max(extent, (sizes.get(id) ?? measured) + outside),
                    0,
                  ),
                0,
              ),
            ),
          0,
        );
      const held = new Map(roots);
      const hold = (id: NodeId, root: SizedRoot) => {
        const size = floored.get(id)!;
        held.set(id, { ...root, min: size, max: size });
      };
      for (const { id, root } of locked) hold(id, root);
      let candidate = solveCeilingRows(groups, held, floored, false);
      if (coverage(candidate) >= score - EPSILON) return candidate;
      for (const { id, root } of locked) held.set(id, root);
      for (const { id, root } of locked) {
        hold(id, root);
        const next = solveCeilingRows(groups, held, floored, false);
        if (coverage(next) >= score - EPSILON) candidate = next;
        else held.set(id, root);
      }
      if (coverage(candidate) >= score - EPSILON) return candidate;
    }
  }
  if (chosen) {
    const stacked = targets.flatMap(({ columns, suppliers }, row) =>
      columns.flatMap(({ members }, index) => {
        suppliers[index] = chosen![row]![index]!;
        return members.length > 1 ? [{ members, suppliers, index }] : [];
      }),
    );
    const compare = (a: number[], b: number[]) =>
      a.findIndex((value, index) => Math.abs(value - b[index]!) > EPSILON);
    const optimize = (incumbent?: number[]) => {
      const checkpoint = program.checkpoint();
      withSuppliers();
      const relative = changes.filter(({ priority }) => priority === 4);
      // The movement objectives keep the first three tiers optimal. Replace
      // the last tier's total movement with successive worst relative changes.
      program.objectives.length = 4;
      let values = solve();
      const distanceAt = (root: (typeof changes)[number]) => {
        const change = values[root.terms[0]![0]!]! - root.initial;
        return root.priority === 3 ? Math.max(0, change) : Math.abs(change);
      };
      const rank = [
        -targets.reduce((sum, { achievement, shift }) => sum + values[achievement]! - shift, 0),
        ...[1, 2, 3].map((tier) =>
          changes.reduce((sum, root) => sum + (root.priority === tier ? distanceAt(root) : 0), 0),
        ),
      ];
      const prefix = incumbent ? compare(rank, incumbent) : -1;
      if (incumbent && prefix >= 0 && rank[prefix]! > incumbent[prefix]!) {
        program.restore(checkpoint);
        return undefined;
      }
      for (const tier of [4, 3, 2, 1]) {
        let pending = changes.filter(({ priority }) => priority === tier);
        while (pending.length) {
          const level = program.objectives.length;
          const initialBound = Math.max(...pending.map(({ initial, weight }) => initial / weight));
          const less = program.variable(0, level, 1);
          const more = program.variable(0, level, -1);
          for (const { initial, terms, weight } of pending)
            program.limit(
              weight * initialBound - initial,
              ...terms,
              [less, weight],
              [more, -weight],
            );
          values = solve();
          const bound = initialBound - values[less]! + values[more]!;
          if (incumbent && prefix < 0 && level === 4 && bound > incumbent[4]! + EPSILON) {
            program.restore(checkpoint);
            return undefined;
          }
          if (bound <= EPSILON) break;
          const relativeAt = (
            { initial, terms, weight }: (typeof changes)[number],
            answer: number[],
          ) => Math.abs(answer[terms[0]![0]!]! - initial) / weight;
          const free = pending.filter((root) => relativeAt(root, values) < bound - EPSILON);
          // A root can leave this level only if some optimal split moves it
          // less. Test ties while holding every earlier objective optimal.
          const probe = program.objectives.length;
          for (const root of pending) {
            if (free.includes(root)) continue;
            for (const [id, factor] of root.terms) program.prefer(id!, probe, -factor);
            const answer = solve();
            program.objectives.length = probe;
            if (relativeAt(root, answer) < bound - EPSILON) free.push(root);
          }
          pending = free;
        }
      }
      const sizes = sizesOf(values);
      rank.push(...relative.map((root) => distanceAt(root) / root.weight).sort((a, b) => b - a));
      program.restore(checkpoint);
      return { sizes, rank };
    };
    let fit = optimize()!;
    for (let pass = 0; pass < stacked.length; pass++) {
      let improved = false;
      for (const { members, suppliers, index } of stacked) {
        let selected = suppliers[index]!;
        for (const member of members) {
          if (member === selected) continue;
          suppliers[index] = member;
          const trial = optimize(fit.rank);
          if (!trial) continue;
          const difference = compare(trial.rank, fit.rank);
          if (difference < 0 || trial.rank[difference]! > fit.rank[difference]!) continue;
          fit = trial;
          selected = member;
          improved = true;
        }
        suppliers[index] = selected;
      }
      if (!improved) break;
    }
    best = fit.sizes;
  }
  trace('workspace', 'ceiling fit solves', solves);
  return best;
}

const baseSum = (extents: readonly Extent[]) => extents.reduce((sum, { base }) => sum + base, 0);

type Term = readonly [variable: number | undefined, coefficient: number];

/** Linear constraints with a feasible origin and lexicographic objectives. */
class Program {
  readonly constraints: { bound: number; terms: Term[] }[] = [];
  objectives: number[][] = [[], [], [], []];
  private variables = 0;

  variable(score = 0, priority = 0, preference = 0): number {
    const id = this.variables++;
    if (score) this.prefer(id, 0, score);
    if (preference) this.prefer(id, priority, preference);
    return id;
  }

  prefer(id: number, priority: number, coefficient: number): void {
    while (this.objectives.length <= priority) this.objectives.push([]);
    this.objectives[priority]![id] = coefficient;
  }

  checkpoint() {
    return {
      constraints: this.constraints.length,
      variables: this.variables,
      objectives: this.objectives.map((row) => row.slice()),
    };
  }

  restore(checkpoint: ReturnType<Program['checkpoint']>): void {
    this.constraints.length = checkpoint.constraints;
    this.variables = checkpoint.variables;
    this.objectives = checkpoint.objectives;
  }

  limit(bound: number, ...terms: Term[]): void {
    this.constraints.push({ bound, terms });
  }

  solve(): number[] {
    const variables = this.variables;
    const end = variables + this.constraints.length;
    const basic = this.constraints.map((_, i) => variables + i);
    const rows = this.constraints.map(({ bound, terms }, i) => {
      const row = new Float64Array(end + 1);
      for (const [id, coefficient] of terms) if (id !== undefined) row[id]! += coefficient;
      row[basic[i]!] = 1;
      if (bound < -EPSILON) trace('workspace', 'ceiling constraint excludes the origin', bound);
      row[end] = bound < 0 && bound >= -EPSILON ? 0 : bound;
      return row;
    });
    const objectives = this.objectives.map((terms) => {
      const row = new Float64Array(end + 1);
      terms.forEach((coefficient, index) => {
        row[index] = coefficient;
      });
      return row;
    });
    const tableau = [...rows, ...objectives];

    // Bland's rule for entering and leaving prevents cycles at tied bounds.
    for (;;) {
      let enter = -1;
      for (let i = 0; i < end; i++) {
        const first = objectives.find((row) => Math.abs(row[i]!) > EPSILON);
        if (first && first[i]! > EPSILON) {
          enter = i;
          break;
        }
      }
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
