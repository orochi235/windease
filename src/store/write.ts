import { type Machine, restoreState } from '../fsm.js';
import type { Node, NodeId } from '../node.js';
import type { StoreCore } from './core.js';
import type { PendingTurn } from './turn.js';

/** What the rest of the store may only read. */
interface Truth {
  readonly nodes: Map<NodeId, Node>;
  rootIds: readonly NodeId[];
  focusedId: NodeId | null;
  readonly turning: Map<NodeId, PendingTurn>;
  readonly populating: Set<NodeId>;
  readonly lifecycleSubscriptions: Map<NodeId, () => void>;
}

const truthOf = (c: StoreCore): Truth => c as unknown as Truth;

interface Entry {
  undo: () => void;
  group: object;
  key: unknown;
  /** Where this key was noted before, for when this entry is undone. */
  earlier: number | undefined;
}

/**
 * The old value of everything written since the last {@link clear}, so a
 * failed operation can be undone. A mark is a position in it: undoing to one
 * takes back every write made after it, newest first.
 */
export class Journal {
  readonly #entries: Entry[] = [];
  /** Where each key was last noted, under the collection holding it. */
  readonly #noted = new Map<object, Map<unknown, number>>();
  readonly #afterUndo: () => void;
  /** The latest mark, or null while nothing could be undone and nothing is kept. */
  #mark: number | null = null;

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

  mark(): number {
    const at = this.#entries.length;
    this.#mark = at;
    return at;
  }

  /** Keep how to put `key` of `group` back, unless this mark already has it. */
  note(group: object, key: unknown, undo: () => void): void {
    if (this.#mark === null) return;
    let keys = this.#noted.get(group);
    if (!keys) {
      keys = new Map();
      this.#noted.set(group, keys);
    }
    const earlier = keys.get(key);
    if (earlier !== undefined && earlier >= this.#mark) return;
    keys.set(key, this.#entries.length);
    this.#entries.push({ undo, group, key, earlier });
  }

  undoTo(mark: number): void {
    while (this.#entries.length > mark) {
      const { undo, group, key, earlier } = this.#entries.pop()!;
      undo();
      const keys = this.#noted.get(group)!;
      if (earlier === undefined) keys.delete(key);
      else keys.set(key, earlier);
    }
    this.#mark = mark;
    this.#afterUndo();
  }

  /** Make every write so far final, and keep none until the next mark. */
  clear(): void {
    this.#entries.length = 0;
    this.#noted.clear();
    this.#mark = null;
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
  settle(nodes: Map<NodeId, Node>): void {
    if (!this.#stale) return;
    this.#stale = false;
    const inOrder = [...nodes].sort(([a], [b]) => this.#ranks.get(a)! - this.#ranks.get(b)!);
    nodes.clear();
    for (const [id, node] of inOrder) nodes.set(id, node);
  }
}

export function writeNode(c: StoreCore, id: NodeId, node: Node): void {
  if (c.journal.keeping) noteNode(c, id);
  c.ranks.add(id);
  truthOf(c).nodes.set(id, node);
}

export function removeNode(c: StoreCore, id: NodeId): void {
  if (!c.nodes.has(id)) return;
  if (c.journal.keeping) noteNode(c, id);
  c.ranks.delete(id);
  truthOf(c).nodes.delete(id);
}

function noteNode(c: StoreCore, id: NodeId): void {
  const prior = c.nodes.get(id);
  const rank = c.ranks.get(id);
  c.journal.note(c.nodes, id, () => {
    if (prior === undefined || rank === undefined) {
      truthOf(c).nodes.delete(id);
      c.ranks.delete(id);
      return;
    }
    truthOf(c).nodes.set(id, prior);
    c.ranks.restore(id, rank);
  });
}

export function writeRoots(c: StoreCore, ids: readonly NodeId[]): void {
  const prior = c.rootIds;
  c.journal.note(c, 'rootIds', () => {
    truthOf(c).rootIds = prior;
  });
  truthOf(c).rootIds = ids;
}

export function writeFocusedId(c: StoreCore, id: NodeId | null): void {
  const prior = c.focusedId;
  c.journal.note(c, 'focusedId', () => {
    truthOf(c).focusedId = prior;
  });
  truthOf(c).focusedId = id;
}

export function writeTurn(c: StoreCore, id: NodeId, turn: PendingTurn | undefined): void {
  writeEntry(c, truthOf(c).turning, id, turn);
}

export function writeSubscription(c: StoreCore, id: NodeId, off: (() => void) | undefined): void {
  writeEntry(c, truthOf(c).lifecycleSubscriptions, id, off);
}

export function writePopulating(c: StoreCore, id: NodeId, on: boolean): void {
  const had = c.populating.has(id);
  if (had === on) return;
  const put = (present: boolean) => {
    if (present) truthOf(c).populating.add(id);
    else truthOf(c).populating.delete(id);
  };
  c.journal.note(c.populating, id, () => put(had));
  put(on);
}

/** Write the token by which an operation tells whether its work was superseded. */
export function writeIdentity<K extends object>(
  c: StoreCore,
  tokens: WeakMap<K, object>,
  key: K,
  token: object,
): void {
  const prior = tokens.get(key);
  c.journal.note(tokens, key, () => {
    if (prior === undefined) tokens.delete(key);
    else tokens.set(key, prior);
  });
  tokens.set(key, token);
}

/** Forget every build window, once the microtask that bounds them runs. */
export function clearPopulating(c: StoreCore): void {
  truthOf(c).populating.clear();
}

/** Keep the state a machine is in, or was in before the transition being observed. */
export function noteMachine<S extends string, E extends string>(
  c: StoreCore,
  machine: Machine<S, E>,
  state: S = machine.state,
): void {
  c.journal.note(machine, 'state', () => restoreState(machine, state));
}

function writeEntry<V>(c: StoreCore, map: Map<NodeId, V>, id: NodeId, value: V | undefined): void {
  if (c.journal.keeping) {
    const prior = map.get(id);
    c.journal.note(map, id, () => putEntry(map, id, prior));
  }
  putEntry(map, id, value);
}

function putEntry<V>(map: Map<NodeId, V>, id: NodeId, value: V | undefined): void {
  if (value === undefined) map.delete(id);
  else map.set(id, value);
}
