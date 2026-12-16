import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { requireNode, type StoreCore } from './core.js';
import type { Ease, TurnOptions } from './options.js';
import { mutate, scheduleNotify, stageDirty } from './transaction.js';
import { writeNode, writeTurn } from './write.js';

/** A running turn. Ticks replace it, keeping `run`. */
export interface PendingTurn {
  /** Identifies this turn from the call that started it to its commit. */
  readonly run: object;
  readonly from: number;
  readonly committed: number | undefined;
  readonly to: number;
  readonly ms: number;
  readonly ease: Ease;
  readonly lastTick: number | undefined;
  readonly elapsed: number;
}

const busyRuns = new WeakSet<object>();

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
      const immediate = { ...existing, run: {} };
      writeTurn(c, id, immediate);
      busyRuns.add(immediate.run);
      try {
        commitTurn(c, id, immediate, deg);
      } finally {
        busyRuns.delete(immediate.run);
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
    c.turning.get(id)?.run !== existing?.run
  )
    return;
  writeTurn(c, id, {
    run: {},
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
    const passed = t.lastTick === undefined ? 0 : Math.max(0, now - t.lastTick);
    // Spelled out: this runs per turn per frame, where a spread is measurably slower.
    writeTurn(c, id, {
      run: t.run,
      from: t.from,
      committed: t.committed,
      to: t.to,
      ms: t.ms,
      ease: t.ease,
      lastTick: now,
      elapsed: t.elapsed + passed,
    });
    // Easing can tick the same store again. The busy turn takes the newer
    // timestamp without recursively entering its easing callback.
    if (!busyRuns.has(t.run)) sampleTurn(c, id, t.run);
  }
  return c.turning.size > 0;
}

/** The turn still running as `run`, as its last tick left it. */
function liveTurn(c: StoreCore, id: NodeId, run: object): PendingTurn | undefined {
  const turn = c.turning.get(id);
  return turn?.run === run ? turn : undefined;
}

function sampleTurn(c: StoreCore, id: NodeId, run: object): void {
  for (let turn = liveTurn(c, id, run); turn; turn = liveTurn(c, id, run)) {
    const { elapsed } = turn;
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
      if (failedGeneration === c.turnTickGeneration && liveTurn(c, id, run)) {
        commitTurn(c, id, turn, c.nodes.get(id)?.hints?.turn, failedGeneration);
      }
      return;
    }
    const live = liveTurn(c, id, run);
    if (!live) return;
    if (live.elapsed !== elapsed) continue;
    if (angle === 0 && turn.from === 0 && c.nodes.get(id)?.hints?.turn === undefined) return;
    if (setTurnAngle(c, id, angle)) publishTurnFrame(c, id);
    return;
  }
}

function easedAngle(turn: PendingTurn, elapsed: number): number {
  busyRuns.add(turn.run);
  try {
    return turn.from + (turn.to - turn.from) * turn.ease(elapsed / turn.ms);
  } finally {
    busyRuns.delete(turn.run);
  }
}

function setTurnAngle(c: StoreCore, id: NodeId, angle: number): boolean {
  const node = c.nodes.get(id);
  if (!node || node.hints?.turn === angle) return false;
  writeNode(c, id, { ...node, hints: { ...node.hints, turn: angle } });
  return true;
}

function publishTurnFrame(c: StoreCore, id: NodeId): void {
  const reportPending = stageDirty(c, id);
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
      !liveTurn(c, id, turn.run) ||
      (generation !== undefined && c.turnTickGeneration !== generation)
    )
      return;
    writeTurn(c, id, undefined);
    const changed = angle !== undefined && setTurnAngle(c, id, angle);
    const reportPending = changed ? stageDirty(c, id) : undefined;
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
  if (turn.committed === angle) mutate(c, commit);
  else c.store.transact(commit, 'turn');
}

export function getCommittedTurn(c: StoreCore, id: NodeId): number | undefined {
  const turn = c.turning.get(id);
  return turn ? turn.committed : c.nodes.get(id)?.hints?.turn;
}
