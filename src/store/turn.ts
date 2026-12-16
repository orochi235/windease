import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { requireNode, type StoreCore, scheduleNotify } from './core.js';
import type { Ease, TurnOptions } from './options.js';

export interface PendingTurn {
  from: number;
  committed: number | undefined;
  to: number;
  ms: number;
  ease: Ease;
  lastTick: number | undefined;
  elapsed: number;
}

const busyTurns = new WeakSet<PendingTurn>();

/** Starts and ends at rest, which is what a card turning on a table does. */
const easeInOutCubic: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function turnTo(c: StoreCore, id: NodeId, deg: number, opts: TurnOptions = {}): void {
  const node = requireNode(c, id);
  if (node.lifecycle.state === 'destroyed' || !Number.isFinite(deg)) return;
  const angle = node.hints?.turn;
  const from = typeof angle === 'number' && Number.isFinite(angle) ? angle : 0;
  const ms = Number.isFinite(opts.ms) && (opts.ms ?? 0) > 0 ? (opts.ms as number) : 0;
  const existing = c.turning.get(id);
  if (ms === 0) {
    if (existing) {
      // A transaction observer may tick before this retarget commits. Keep
      // the earlier history baseline without letting that tick finish it.
      const immediate = { ...existing };
      c.turning.set(id, immediate);
      busyTurns.add(immediate);
      try {
        commitTurn(c, id, immediate, deg);
      } finally {
        busyTurns.delete(immediate);
      }
    } else if (node.hints?.turn !== deg) {
      c.store.transact(() => {
        const live = c.nodes.get(id);
        if (
          live?.lifecycle !== node.lifecycle ||
          live.lifecycle.state === 'destroyed' ||
          !Object.is(live.hints?.turn, angle) ||
          c.turning.has(id)
        )
          return;
        c.store.setHints(id, { turn: deg });
      }, 'turn');
    }
    return;
  }
  trace('store', `turnTo: ${id} ${from.toFixed(1)}° → ${deg.toFixed(1)}° over ${ms}ms`);
  const live = c.nodes.get(id);
  if (
    live?.lifecycle !== node.lifecycle ||
    live.lifecycle.state === 'destroyed' ||
    !Object.is(live.hints?.turn, angle) ||
    c.turning.get(id) !== existing
  )
    return;
  c.turning.set(id, {
    from,
    committed: existing ? existing.committed : node.hints?.turn,
    to: deg,
    ms,
    ease: opts.ease ?? easeInOutCubic,
    lastTick: undefined,
    elapsed: 0,
  });
  c.store.events.emit('turn.started', { id });
}

export function tick(c: StoreCore, now: number): boolean {
  if (!Number.isFinite(now)) return c.turning.size > 0;
  const generation = ++c.turnTickGeneration;
  for (const [id, t] of [...c.turning]) {
    if (generation !== c.turnTickGeneration) break;
    if (c.turning.get(id) !== t) continue;
    // The first tick establishes the epoch, so a turn registered between
    // frames still gets its whole duration.
    if (t.lastTick !== undefined) t.elapsed += Math.max(0, now - t.lastTick);
    t.lastTick = now;
    // Easing can tick the same store again. The busy turn takes the newer
    // timestamp without recursively entering its easing callback.
    if (!busyTurns.has(t)) sampleTurn(c, id, t);
  }
  return c.turning.size > 0;
}

function sampleTurn(c: StoreCore, id: NodeId, turn: PendingTurn): void {
  while (c.turning.get(id) === turn) {
    const elapsed = turn.elapsed;
    if (elapsed >= turn.ms) {
      commitTurn(c, id, turn, turn.to, c.turnTickGeneration);
      return;
    }
    if (elapsed === 0) return;
    let angle: number;
    try {
      angle = easedAngle(turn, elapsed);
    } catch (error) {
      const failedGeneration = c.turnTickGeneration;
      trace('store', `turn: ${id} stopped because its easing callback threw`, error);
      if (failedGeneration === c.turnTickGeneration && c.turning.get(id) === turn) {
        commitTurn(c, id, turn, c.nodes.get(id)?.hints?.turn, failedGeneration);
      }
      return;
    }
    if (c.turning.get(id) !== turn) return;
    if (turn.elapsed !== elapsed) continue;
    if (angle === 0 && turn.from === 0 && c.nodes.get(id)?.hints?.turn === undefined) return;
    if (setTurnAngle(c, id, angle)) publishTurnFrame(c, id);
    return;
  }
}

function easedAngle(turn: PendingTurn, elapsed: number): number {
  busyTurns.add(turn);
  try {
    return turn.from + (turn.to - turn.from) * turn.ease(elapsed / turn.ms);
  } finally {
    busyTurns.delete(turn);
  }
}

function setTurnAngle(c: StoreCore, id: NodeId, angle: number): boolean {
  const node = c.nodes.get(id);
  if (!node || node.hints?.turn === angle) return false;
  c.nodes.set(id, { ...node, hints: { ...node.hints, turn: angle } });
  return true;
}

function publishTurnFrame(c: StoreCore, id: NodeId): void {
  const reportPending = c.publisher.stageDirty(id);
  c.store.events.emit('turn.frame', { id });
  reportPending();
  scheduleNotify(c);
}

function commitTurn(
  c: StoreCore,
  id: NodeId,
  turn: PendingTurn,
  angle: number | undefined,
  generation?: number,
): void {
  const commit = () => {
    if (
      c.turning.get(id) !== turn ||
      (generation !== undefined && c.turnTickGeneration !== generation)
    )
      return;
    c.turning.delete(id);
    const changed = angle !== undefined && setTurnAngle(c, id, angle);
    const reportPending = changed ? c.publisher.stageDirty(id) : undefined;
    if (turn.committed !== angle) {
      c.store.events.emit('node.hintsChanged', {
        id,
        changes: { turn: { from: turn.committed, to: angle } },
      });
    } else if (changed) c.store.events.emit('turn.frame', { id });
    // A pending listener can write a newer hint, so report pending after
    // the commit event. A listener to that event can already flush the frame.
    reportPending?.();
    if (changed) scheduleNotify(c);
  };
  if (turn.committed === angle) commit();
  else c.store.transact(commit, 'turn');
}

export function getCommittedTurn(c: StoreCore, id: NodeId): number | undefined {
  const turn = c.turning.get(id);
  return turn ? turn.committed : c.nodes.get(id)?.hints?.turn;
}
