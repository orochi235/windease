import { rememberDeparture } from './restore-lineage.js';
import { captureMachineState, type Machine } from '../fsm.js';
import type { Node, NodeId } from '../node.js';
import type { StoreCore } from './core.js';
import type { PendingTurn } from './turn.js';

/** What the rest of the store may only read. */
interface Truth {
  readonly nodes: Map<NodeId, Node>;
  rootIds: readonly NodeId[];
  focusedId: NodeId | null;
  readonly turning: Map<NodeId, PendingTurn>;
  readonly populating: Map<NodeId, object>;
  readonly lifecycleSubscriptions: Map<NodeId, Subscription>;
}

const truthOf = (c: StoreCore): Truth => c as unknown as Truth;

interface Entry {
  undo: () => void;
  group: object;
  key: unknown;
  /** The record a node write replaced. */
  prior: Node | undefined;
  /** The state a machine write replaced. */
  machineState: string | undefined;
  /** Where this key was noted before, for when this entry is undone. */
  earlier: number | undefined;
}

/** Journals this short are searched, which costs less than indexing them: most mutations write a few keys. */
const SEARCHED = 12;

export const BEFORE_WRITE = Symbol('beforeWrite');

interface Savepoint {
  readonly at: number;
  readonly outer: number;
}

/** The release of a node's current machine attachment. */
export interface Subscription {
  readonly off: () => void;
}

/**
 * The old value of everything written since the last {@link clear}, so a
 * failed operation can be undone. A mark is a position in it: undoing to one
 * takes back every write made after it, newest first.
 */
export class Journal {
  readonly #entries: Entry[] = [];
  /** Where each key was last noted, under the collection holding it. Null while few enough to search. */
  #noted: Map<object, Map<unknown, number>> | null = null;
  readonly #afterUndo: () => void;
  /** The latest mark, or null while nothing could be undone and nothing is kept. */
  #mark: number | null = null;
  #finalizers: Set<() => void> | undefined;

  constructor(afterUndo: () => void = () => {}) {
    this.#afterUndo = afterUndo;
  }

  /** Whether a write must be noted: callers check before building an undo, which each write would pay for. */
  get keeping(): boolean {
    return this.#mark !== null;
  }

  get size(): number {
    return this.#entries.length;
  }

  /** The collection and key of each write kept from entry `from` on, oldest first. */
  *written(from = 0): Iterable<readonly [group: object, key: unknown]> {
    for (let i = from; i < this.#entries.length; i++) {
      const { group, key } = this.#entries[i]!;
      yield [group, key];
    }
  }

  /** The nodes written from entry `from` on, each with the record it had before. */
  *replaced(
    nodes: ReadonlyMap<NodeId, Node>,
    from: number,
  ): Iterable<readonly [id: NodeId, prior: Node | undefined]> {
    for (let i = from; i < this.#entries.length; i++) {
      const { group, key, prior } = this.#entries[i]!;
      if (group === nodes) yield [key as NodeId, prior];
    }
  }

  /** A machine's state at the start of the operation that is still open. */
  stateBefore<S extends string>(machine: { readonly state: S }, from: number): S {
    let at = this.#find(MACHINES, machine);
    let state = machine.state;
    while (at !== undefined && at >= from) {
      const entry = this.#entries[at]!;
      state = entry.machineState as S;
      at = entry.earlier;
    }
    return state;
  }

  /** Machine states held before the journal's writes, including retired machines. */
  *previousStates(from = 0): Iterable<readonly [object, string]> {
    for (let i = from; i < this.#entries.length; i++) {
      const { group, key, machineState } = this.#entries[i]!;
      if (group === MACHINES) yield [key as object, machineState as string];
    }
  }

  mark(): number {
    const at = this.#entries.length;
    this.#mark = at;
    return at;
  }

  /** A mark inside the latest one, to be ended with {@link release}. */
  savepoint(): Savepoint {
    const outer = this.#mark ?? 0;
    return { at: this.mark(), outer };
  }

  /** End a savepoint, dropping the notes the mark around it already has older ones for. */
  release({ at, outer }: Savepoint): void {
    let kept = at;
    for (let i = at; i < this.#entries.length; i++) {
      const entry = this.#entries[i]!;
      if (entry.earlier !== undefined && entry.earlier >= outer) {
        this.#index(entry.group, entry.key, entry.earlier);
        continue;
      }
      if (kept !== i) {
        this.#entries[kept] = entry;
        this.#index(entry.group, entry.key, kept);
      }
      kept += 1;
    }
    this.#entries.length = kept;
    this.#mark = outer;
  }

  /** @internal For tests: called before each journaled write, where a throw is a write that failed. */
  [BEFORE_WRITE]: (() => void) | undefined;

  /** Keep how to put `key` of `group` back, unless this mark already has it. */
  note(group: object, key: unknown, undo: () => void, prior?: Node, machineState?: string): void {
    if (this.#mark === null) return;
    this[BEFORE_WRITE]?.();
    const earlier = this.#find(group, key);
    if (earlier !== undefined && earlier >= this.#mark) return;
    this.#entries.push({ undo, group, key, earlier, prior, machineState });
    if (this.#noted) this.#index(group, key, this.#entries.length - 1);
    else if (this.#entries.length > SEARCHED) {
      this.#noted = new Map();
      for (const [at, entry] of this.#entries.entries()) this.#index(entry.group, entry.key, at);
    }
  }

  /** Whether rollback would remove this registration or restore an older one. */
  registrationPending(nodes: ReadonlyMap<NodeId, Node>, node: Node): boolean {
    let at = this.#find(nodes, node.id);
    if (at === undefined) return false;
    while (this.#entries[at]!.earlier !== undefined) at = this.#entries[at]!.earlier!;
    return this.#entries[at]!.prior?.lifecycle !== node.lifecycle;
  }

  #find(group: object, key: unknown): number | undefined {
    if (this.#noted) return this.#noted.get(group)?.get(key);
    for (let at = this.#entries.length - 1; at >= 0; at--) {
      const entry = this.#entries[at]!;
      if (entry.key === key && entry.group === group) return at;
    }
    return undefined;
  }

  #index(group: object, key: unknown, at: number | undefined): void {
    if (!this.#noted) return;
    let keys = this.#noted.get(group);
    if (!keys) {
      keys = new Map();
      this.#noted.set(group, keys);
    }
    if (at === undefined) keys.delete(key);
    else keys.set(key, at);
  }

  undoTo(mark: number): void {
    while (this.#entries.length > mark) {
      const { undo, group, key, earlier } = this.#entries.pop()!;
      undo();
      this.#index(group, key, earlier);
    }
    this.#mark = mark;
    this.#afterUndo();
  }

  /** Finish an effect only when the journal commits. */
  finalize(run: () => void): void {
    if (!this.keeping) {
      run();
      return;
    }
    this.#finalizers ??= new Set();
    const finalizers = this.#finalizers;
    this.note(finalizers, run, () => finalizers.delete(run));
    finalizers.add(run);
  }

  /** Make every write so far final, and keep none until the next mark. */
  clear(): void {
    this.#entries.length = 0;
    this.#noted = null;
    this.#mark = null;
    const finalizers = this.#finalizers;
    this.#finalizers = undefined;
    if (finalizers) for (const finalize of finalizers) finalize();
  }
}

/** The live nodes, with what a cascade would otherwise climb every ancestor to learn. */
export interface TruthNodes extends ReadonlyMap<NodeId, Node> {
  /** Counts records added, removed, or given another parent, rollback included. */
  readonly structureVersion: number;
  /** Whether any container has `id` as its `lastFocusedId`. */
  isRemembered(id: NodeId): boolean;
}

/** Preserve traversal progress when rollback has to rebuild the live map. */
export class TruthNodeMap extends Map<NodeId, Node> implements TruthNodes {
  /** How many containers have each id as their `lastFocusedId`. */
  readonly #remembered = new Map<NodeId, number>();
  #structureVersion = 0;

  get structureVersion(): number {
    return this.#structureVersion;
  }

  isRemembered(id: NodeId): boolean {
    return this.#remembered.has(id);
  }

  override set(id: NodeId, node: Node): this {
    const prior = this.get(id);
    if (!prior || prior.membership?.parentId !== node.membership?.parentId)
      this.#structureVersion += 1;
    this.#remember(prior?.container?.lastFocusedId, node.container?.lastFocusedId);
    return super.set(id, node);
  }

  override delete(id: NodeId): boolean {
    const prior = this.get(id);
    if (!prior) return false;
    this.#structureVersion += 1;
    this.#remember(prior.container?.lastFocusedId, undefined);
    return super.delete(id);
  }

  override clear(): void {
    this.#structureVersion += 1;
    this.#remembered.clear();
    super.clear();
  }

  #remember(from: NodeId | undefined, to: NodeId | undefined): void {
    if (from === to) return;
    if (from !== undefined) {
      const left = (this.#remembered.get(from) ?? 0) - 1;
      if (left > 0) this.#remembered.set(from, left);
      else this.#remembered.delete(from);
    }
    if (to !== undefined) this.#remembered.set(to, (this.#remembered.get(to) ?? 0) + 1);
  }

  override keys() {
    return this.#iterate((id) => id);
  }

  override values() {
    return this.#iterate((_id, node) => node);
  }

  override entries() {
    return this.#iterate((id, node): [NodeId, Node] => [id, node]);
  }

  override [Symbol.iterator]() {
    return this.entries();
  }

  override forEach(
    callback: (node: Node, id: NodeId, map: Map<NodeId, Node>) => void,
    own?: unknown,
  ) {
    for (const [id, node] of this) callback.call(own, node, id, this);
  }

  #iterate<T>(read: (id: NodeId, node: Node) => T) {
    const ids = [...super.keys()];
    const map = this;
    return (function* (): Generator<T, undefined, unknown> {
      for (const id of ids) {
        const node = map.get(id);
        if (node) yield read(id, node);
      }
      return undefined;
    })();
  }
}

/** Each node's place in the map, so one removed and restored goes back to it. */
export class NodeRanks {
  readonly #ranks = new Map<NodeId, number>();
  #next = 0;
  #stale = false;

  get(id: NodeId): number | undefined {
    return this.#ranks.get(id);
  }

  /** The rank the next id added will take: every id ranked since a read of this is at or past it. */
  get next(): number {
    return this.#next;
  }

  /** Rank an id new to the map last, as the map itself orders it. */
  add(id: NodeId): void {
    if (!this.#ranks.has(id)) this.#ranks.set(id, this.#next++);
  }

  delete(id: NodeId): void {
    this.#ranks.delete(id);
  }

  restore(id: NodeId, rank: number): void {
    this.#stale ||= this.#ranks.get(id) !== rank;
    this.#ranks.set(id, rank);
  }

  /** Put the map back in rank order, if an undo re-added a node. */
  settle<V>(nodes: Map<NodeId, V>): void {
    if (!this.#stale) return;
    this.#stale = false;
    const inOrder = [...nodes].sort(([a], [b]) => this.#ranks.get(a)! - this.#ranks.get(b)!);
    nodes.clear();
    for (const [id, node] of inOrder) nodes.set(id, node);
  }
}

/** Turns are left out: one advances every frame, and nothing that caches on the version reads them. */
function bump(c: StoreCore): void {
  c.version = ++c.nextVersion;
}

export function writeNode(c: StoreCore, id: NodeId, node: Node): void {
  if (c.recentTabChanges !== undefined)
    c.captureParentRecentTab(c.nodes.get(id)?.membership?.parentId);
  bump(c);
  if (c.journal.keeping) noteNode(c, id);
  c.ranks.add(id);
  truthOf(c).nodes.set(id, node);
}

export function removeNode(c: StoreCore, id: NodeId): void {
  const node = c.nodes.get(id);
  if (!node) return;
  rememberDeparture(c, node);
  bump(c);
  if (c.journal.keeping) noteNode(c, id);
  c.ranks.delete(id);
  truthOf(c).nodes.delete(id);
}

function noteNode(c: StoreCore, id: NodeId): void {
  const prior = c.nodes.get(id);
  const rank = c.ranks.get(id);
  c.journal.note(
    c.nodes,
    id,
    () => {
      if (prior === undefined || rank === undefined) {
        truthOf(c).nodes.delete(id);
        c.ranks.delete(id);
        return;
      }
      truthOf(c).nodes.set(id, prior);
      c.ranks.restore(id, rank);
    },
    prior,
  );
}

/** Remove a root, deferring the order copy during a wholesale teardown. */
export function removeRoot(c: StoreCore, id: NodeId): void {
  const batch = c.rootRemovalBatch;
  if (batch) {
    const { pending } = batch;
    if (!pending.has(id)) {
      c.journal.note(pending, id, () => pending.delete(id));
      pending.add(id);
    }
    return;
  }
  const ids = c.rootIds;
  const index = ids.indexOf(id);
  if (index >= 0) writeRoots(c, [...ids.slice(0, index), ...ids.slice(index + 1)]);
}

/** Materialize pending removals before exposing the order or changing it. */
export function flushRemovedRoots(c: StoreCore, ids: readonly NodeId[]): readonly NodeId[] {
  const batch = c.rootRemovalBatch;
  if (!batch?.pending.size) return ids;
  const { pending } = batch;
  const remaining = ids.filter((id) => !pending.has(id));
  c.journal.note(batch, 'pending', () => {
    batch.pending = pending;
  });
  batch.pending = new Set();
  writeRoots(c, remaining);
  return remaining;
}

export function writeRoots(c: StoreCore, ids: readonly NodeId[]): void {
  const prior = c.rootIds;
  bump(c);
  c.journal.note(c, 'rootIds', () => {
    truthOf(c).rootIds = prior;
  });
  truthOf(c).rootIds = ids;
}

export function writeFocusedId(c: StoreCore, id: NodeId | null): void {
  const prior = c.focusedId;
  bump(c);
  c.journal.note(c, 'focusedId', () => {
    truthOf(c).focusedId = prior;
  });
  truthOf(c).focusedId = id;
}

export function writeTurn(c: StoreCore, id: NodeId, turn: PendingTurn | undefined): void {
  const map = truthOf(c).turning;
  const { turnRanks } = c;
  if (c.journal.keeping) {
    const prior = map.get(id);
    const rank = turnRanks.get(id);
    c.journal.note(map, id, () => {
      putEntry(map, id, prior);
      if (rank === undefined) turnRanks.delete(id);
      else turnRanks.restore(id, rank);
    });
  }
  if (turn === undefined) turnRanks.delete(id);
  else turnRanks.add(id);
  putEntry(map, id, turn);
}

export function beginTurnTick(c: StoreCore): number {
  if (c.journal.keeping) {
    const generation = c.turnTickGeneration;
    c.journal.note(c, 'turnTickGeneration', () => {
      c.turnTickGeneration = generation;
    });
  }
  return ++c.turnTickGeneration;
}

/** Move a turn on to `now`. With nothing to undo it is edited in place: this runs per turn per frame. */
export function advanceTurn(c: StoreCore, id: NodeId, turn: PendingTurn, now: number): PendingTurn {
  const passed = turn.lastTick === undefined ? 0 : Math.max(0, now - turn.lastTick);
  const elapsed = turn.elapsed + passed;
  if (c.journal.keeping) {
    const next = { ...turn, lastTick: now, elapsed };
    writeTurn(c, id, next);
    return next;
  }
  const live = turn as { -readonly [K in keyof PendingTurn]: PendingTurn[K] };
  live.lastTick = now;
  live.elapsed = elapsed;
  return turn;
}

/** Attach a node's machines to the store, or with no `attach` let them go. */
export function writeSubscription(
  c: StoreCore,
  id: NodeId,
  attach: ((isCurrent: () => boolean) => () => void) | undefined,
): void {
  const map = truthOf(c).lifecycleSubscriptions;
  const prior = map.get(id);
  let next: Subscription | undefined;
  if (c.journal.keeping) {
    c.journal.note(map, id, () => putEntry(map, id, prior));
    // Even an attachment removed again within this transaction belongs to
    // the rollback until the removal commits.
    if (attach) c.journal.note(map, {}, () => next?.off());
  }
  if (prior) c.journal.finalize(prior.off);
  next = attach && { off: attach(() => next !== undefined && map.get(id) === next) };
  putEntry(map, id, next);
}

export function writePopulating(c: StoreCore, id: NodeId, window: object | false): void {
  const map = truthOf(c).populating;
  const previous = map.get(id);
  const next = window || undefined;
  if (previous === next) return;
  bump(c);
  c.journal.note(map, id, () => putEntry(map, id, previous));
  putEntry(map, id, next);
}

/** Write what a module remembers about a node off its record, such as the token that says its work was superseded. `undefined` forgets it. */
export function writeIdentity<K extends object, V extends object>(
  c: StoreCore,
  tokens: WeakMap<K, V>,
  key: K,
  token: V | undefined,
): void {
  const prior = tokens.get(key);
  if (prior === token) return;
  bump(c);
  c.journal.note(tokens, key, () => {
    if (prior === undefined) tokens.delete(key);
    else tokens.set(key, prior);
  });
  if (token === undefined) tokens.delete(key);
  else tokens.set(key, token);
}

/** The journal group machine states are noted under. */
export const MACHINES = {};

/** Keep the state a machine is in, ahead of a transition. */
export function noteMachine<S extends string, E extends string>(
  c: StoreCore,
  machine: Machine<S, E>,
): void {
  bump(c);
  c.journal.note(MACHINES, machine, captureMachineState(machine), undefined, machine.state);
}

function putEntry<V>(map: Map<NodeId, V>, id: NodeId, value: V | undefined): void {
  if (value === undefined) map.delete(id);
  else map.set(id, value);
}
