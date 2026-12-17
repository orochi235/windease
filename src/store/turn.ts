import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { requireNode, type StoreCore } from './core.js';
import type { Ease, TurnOptions } from './options.js';
import { askPolicy, assertMayChange, markDirty, mutate, reportWrite } from './transaction.js';
import { advanceTurn, beginTurnTick, writeNode, writeTurn } from './write.js';

/** A running turn. Only `advanceTurn` moves it on. */
export interface PendingTurn {
  readonly from: number;
  readonly committed: number | undefined;
  readonly to: number;
  readonly ms: number;
  readonly ease: Ease;
  readonly lastTick: number | undefined;
  readonly elapsed: number;
}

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
    if (existing) commitTurn(c, id, existing, deg);
    else if (angle !== deg) c.store.transact(() => c.store.setHints(id, { turn: deg }), 'turn');
    return;
  }
  trace('store', `turnTo: ${id} ${from.toFixed(1)}° → ${deg.toFixed(1)}° over ${ms}ms`);
  writeTurn(c, id, {
    from,
    committed: existing ? existing.committed : angle,
    to: deg,
    ms,
    ease: opts.ease ?? easeInOutCubic,
    lastTick: undefined,
    elapsed: 0,
  });
  c.store.events.emit('turn.started', { id });
}

/** Each turn's frame is a change of its own, so a listener to one can tick again or retarget the rest. */
export function tick(c: StoreCore, now: number): boolean {
  if (!Number.isFinite(now)) return c.turning.size > 0;
  assertMayChange(c);
  const generation = beginTurnTick(c);
  for (const [id, turn] of [...c.turning]) {
    if (generation !== c.turnTickGeneration) break;
    if (c.turning.get(id) !== turn) continue;
    // The first tick establishes the epoch, so a turn registered between
    // frames still gets its whole duration.
    sampleTurn(c, id, advanceTurn(c, id, turn, now));
  }
  return c.turning.size > 0;
}

function sampleTurn(c: StoreCore, id: NodeId, turn: PendingTurn): void {
  const { elapsed } = turn;
  if (elapsed >= turn.ms) {
    commitTurn(c, id, turn, turn.to);
    return;
  }
  if (elapsed === 0) return;
  let angle: number;
  try {
    angle = easedAngle(c, turn);
  } catch (error) {
    trace('store', `turn: ${id} stopped because its easing callback threw`, error);
    commitTurn(c, id, turn, c.nodes.get(id)?.hints?.turn);
    return;
  }
  if (angle === 0 && turn.from === 0 && c.nodes.get(id)?.hints?.turn === undefined) return;
  if (setTurnAngle(c, id, angle)) reportWrite(c, id, 'turn.frame', { id });
}

function easedAngle(c: StoreCore, turn: PendingTurn): number {
  const progress = turn.elapsed / turn.ms;
  const eased = askPolicy(
    c.store,
    () => turn.ease(progress),
    () => easeInOutCubic(progress),
  );
  return turn.from + (turn.to - turn.from) * eased;
}

function setTurnAngle(c: StoreCore, id: NodeId, angle: number): boolean {
  const node = c.nodes.get(id);
  if (!node || node.hints?.turn === angle) return false;
  writeNode(c, id, { ...node, hints: { ...node.hints, turn: angle } });
  return true;
}

function commitTurn(
  c: StoreCore,
  id: NodeId,
  { committed }: PendingTurn,
  angle: number | undefined,
): void {
  const commit = () => {
    writeTurn(c, id, undefined);
    const changed = angle !== undefined && setTurnAngle(c, id, angle);
    if (changed) markDirty(c, id);
    if (committed !== angle) {
      c.store.events.emit('node.hintsChanged', {
        id,
        changes: { turn: { from: committed, to: angle } },
      });
    } else if (changed) c.store.events.emit('turn.frame', { id });
  };
  if (committed === angle) mutate(c, commit);
  else c.store.transact(commit, 'turn');
}

export function getCommittedTurn(c: StoreCore, id: NodeId): number | undefined {
  const turn = c.turning.get(id);
  return turn ? turn.committed : c.nodes.get(id)?.hints?.turn;
}
