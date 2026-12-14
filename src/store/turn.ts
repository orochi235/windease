import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { replaceNode, requireNode, type StoreCore, scheduleNotify } from './core.js';
import type { Ease, TurnOptions } from './options.js';

export interface PendingTurn {
  from: number;
  committed: number | undefined;
  to: number;
  ms: number;
  ease: Ease;
  /** Set by the first `tick`, so a turn registered between frames keeps its
   *  whole duration however late the driver gets to it. */
  start: number | undefined;
}

/** Starts and ends at rest, which is what a card turning on a table does. */
const easeInOutCubic: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function turnTo(c: StoreCore, id: NodeId, deg: number, opts: TurnOptions = {}): void {
  const node = requireNode(c, id);
  if (!Number.isFinite(deg)) return;
  const from = node.hints?.turn ?? 0;
  const ms = Number.isFinite(opts.ms) && (opts.ms ?? 0) > 0 ? (opts.ms as number) : 0;
  const existing = c.turning.get(id);
  if (ms === 0) {
    if (existing) commitTurn(c, id, existing, deg);
    else if (node.hints?.turn !== deg) {
      c.store.transact(() => c.store.setHints(id, { turn: deg }), 'turn');
    }
    return;
  }
  c.turning.set(id, {
    from,
    committed: existing ? existing.committed : node.hints?.turn,
    to: deg,
    ms,
    ease: opts.ease ?? easeInOutCubic,
    start: undefined,
  });
  trace('store', `turnTo: ${id} ${from.toFixed(1)}° → ${deg.toFixed(1)}° over ${ms}ms`);
  c.store.events.emit('turn.started', { id });
}

export function tick(c: StoreCore, now: number): boolean {
  if (c.turning.size === 0 || !Number.isFinite(now)) return false;
  for (const [id, t] of [...c.turning]) {
    if (c.turning.get(id) !== t) continue;
    // The first tick establishes the epoch, so a turn registered between
    // frames still gets its whole duration.
    if (t.start === undefined) t.start = now;
    const elapsed = now - t.start;
    if (elapsed >= t.ms) {
      commitTurn(c, id, t, t.to);
      continue;
    }
    const p = Math.max(0, elapsed / t.ms);
    const angle = t.from + (t.to - t.from) * t.ease(p);
    if (c.turning.get(id) === t) writeTurnFrame(c, id, angle);
  }
  return c.turning.size > 0;
}

function writeTurnFrame(c: StoreCore, id: NodeId, angle: number): void {
  if (c.nodes.get(id)?.hints?.turn === angle) return;
  replaceNode(c, id, (node) => ({ ...node, hints: { ...node.hints, turn: angle } }));
  scheduleNotify(c);
}

function commitTurn(c: StoreCore, id: NodeId, turn: PendingTurn, angle: number): void {
  const commit = () => {
    if (c.turning.get(id) !== turn) return;
    c.turning.delete(id);
    writeTurnFrame(c, id, angle);
    if (turn.committed !== angle) {
      c.store.events.emit('node.hintsChanged', {
        id,
        changes: { turn: { from: turn.committed, to: angle } },
      });
    }
  };
  if (turn.committed === angle) commit();
  else c.store.transact(commit, 'turn');
}

export function getCommittedTurn(c: StoreCore, id: NodeId): number | undefined {
  const turn = c.turning.get(id);
  return turn ? turn.committed : c.nodes.get(id)?.hints?.turn;
}
