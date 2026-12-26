import {
  DEFER_PLACEMENT_OWNERS,
  type DeferredPlacementOptions,
} from './layout/placement-proposal.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { isRecord, samePlacementValue } from './same-config.js';
import type { MutateOptions, Store } from './store/index.js';
import { trace } from './trace.js';

/** One value a drag wrote: what was there first, and what the drag last left. */
interface Written {
  from: unknown;
  to: unknown;
}

interface PaneLog {
  lifecycle: Node['lifecycle'];
  placement: Map<string, Written>;
  /** A workspace root's `hints.size`, which it has in place of a placement. */
  hint?: Written | undefined;
  /** Its owner puts the placement in the store, possibly later. */
  handedOff: boolean;
  /** Written only to hold its rendered size, which a resize lock lets through. */
  hold: boolean;
}

/** Everything one drag has written, so canceling it can put each value back. */
export interface DragLog {
  /** The panes whose extent changed, rather than ones only held in place. */
  readonly resized: Set<NodeId>;
  readonly panes: Map<NodeId, PaneLog>;
  /** Keys of the container's config, as a grid's `tracks`. */
  readonly config: Map<string, Written>;
  /** The container's strategy state. */
  state: Written | undefined;
  /** How many values it has taken, which tells a step that wrote something from one that did not. */
  writes: number;
}

export function createDragLog(): DragLog {
  return { resized: new Set(), panes: new Map(), config: new Map(), state: undefined, writes: 0 };
}

function note(into: Map<string, Written>, key: string, from: unknown, to: unknown): void {
  const seen = into.get(key);
  if (seen) seen.to = to;
  else into.set(key, { from, to });
}

function paneOf(log: DragLog, id: NodeId, lifecycle: Node['lifecycle']): PaneLog {
  let pane = log.panes.get(id);
  if (!pane) {
    pane = { lifecycle, placement: new Map(), handedOff: false, hold: true };
    log.panes.set(id, pane);
  }
  return pane;
}

export function logPlacement(
  log: DragLog,
  id: NodeId,
  lifecycle: Node['lifecycle'],
  before: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
  how: { handedOff: boolean; hold: boolean },
): void {
  const pane = paneOf(log, id, lifecycle);
  pane.handedOff ||= how.handedOff;
  pane.hold &&= how.hold;
  log.writes++;
  for (const [key, to] of Object.entries(patch)) note(pane.placement, key, before[key], to);
}

export function logHint(
  log: DragLog,
  { id, lifecycle, hints }: Pick<Node, 'id' | 'lifecycle' | 'hints'>,
  to: NodeHints['size'],
): void {
  const pane = paneOf(log, id, lifecycle);
  pane.hold = false;
  log.writes++;
  pane.hint = { from: pane.hint ? pane.hint.from : hints?.size, to };
}

export function logConfig(log: DragLog, from: unknown, to: unknown): void {
  if (!isRecord(from) || !isRecord(to)) return;
  log.writes++;
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)]))
    if (!Object.is(from[key], to[key])) note(log.config, key, from[key], to[key]);
}

export function logState(log: DragLog, from: unknown, to: unknown): void {
  log.writes++;
  log.state = { from: log.state ? log.state.from : from, to };
}

/** Add a step that landed to the drag it belongs to. */
export function mergeDragLog(into: DragLog, step: DragLog): void {
  // A pane replaced since the last step keeps nothing of what was written to the old one.
  for (const [id, { lifecycle }] of step.panes) {
    const seen = into.panes.get(id);
    if (!seen || seen.lifecycle === lifecycle) continue;
    into.panes.delete(id);
    into.resized.delete(id);
  }
  for (const id of step.resized) into.resized.add(id);
  for (const [id, pane] of step.panes) {
    const seen = into.panes.get(id);
    if (!seen) {
      into.panes.set(id, pane);
      continue;
    }
    seen.handedOff ||= pane.handedOff;
    seen.hold &&= pane.hold;
    for (const [key, { from, to }] of pane.placement) note(seen.placement, key, from, to);
    if (pane.hint)
      seen.hint = { from: seen.hint ? seen.hint.from : pane.hint.from, to: pane.hint.to };
  }
  for (const [key, { from, to }] of step.config) note(into.config, key, from, to);
  if (step.state) logState(into, step.state.from, step.state.to);
  into.writes += step.writes;
}

/**
 * Whether a value is still the drag's to put back. One that is no longer what the drag left
 * belongs to whoever changed it. A controlled pane's may only land later, so it always is.
 */
function stillOurs(pane: PaneLog | undefined, left: unknown, current: unknown): boolean {
  return pane?.handedOff === true || samePlacementValue(current, left);
}

/**
 * `captured`, with what a pane holds now in place of any value `logs` no longer own, so putting
 * it back leaves that value alone. The latest log comes last. `along` reads the part of a value
 * the drag writes.
 */
export function withNewerValues<T extends Readonly<Record<string, unknown>>>(
  node: Node,
  captured: T,
  logs: readonly DragLog[],
  keys: readonly (keyof T & string)[],
  along: (value: unknown) => unknown,
): T {
  const panes = logs.flatMap((log) => log.panes.get(node.id) ?? []).reverse();
  if (panes.length === 0) return captured;
  const holder = panes.find((pane) => pane.handedOff);
  const next: Record<string, unknown> = { ...captured };
  for (const key of keys) {
    const written = node.membership
      ? panes.find((pane) => pane.placement.has(key))?.placement.get(key)
      : panes.find((pane) => pane.hint)?.hint;
    const current = node.membership ? node.membership.placement[key] : node.hints?.size;
    const left = written ? written.to : captured[key];
    if (!stillOurs(holder, along(left), along(current))) next[key] = current;
  }
  return next as T;
}

type WritePlacement = (
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: MutateOptions & DeferredPlacementOptions,
) => void;

/**
 * Put back everything a canceled drag wrote, in one transaction. A value that is
 * no longer what the drag left belongs to whoever changed it, and stays. Returns
 * false, having written nothing, when a lock taken since the press forbids it.
 */
export function undoDrag(
  store: Store,
  parentId: NodeId | undefined,
  log: DragLog,
  write?: WritePlacement,
): boolean {
  const truth = store.truth;
  if (parentId !== undefined && (!truth.getNode(parentId) || truth.isLocked(parentId, 'arrange')))
    return false;
  const live = (id: NodeId, pane: PaneLog) => {
    const node = truth.getNode(id);
    return node?.lifecycle === pane.lifecycle && node.membership?.parentId === parentId
      ? node
      : undefined;
  };
  for (const [id, pane] of log.panes)
    if (!pane.hold && live(id, pane) && truth.isLocked(id, 'resize')) return false;

  const owners: (() => void)[] = [];
  store.transact(() => {
    for (const [id, pane] of log.panes) {
      const node = live(id, pane);
      if (!node) continue;
      if (pane.hint && stillOurs(undefined, pane.hint.to, node.hints?.size))
        store.setHints(id, { size: pane.hint.from as NodeHints['size'] });
      const placement = node.membership?.placement;
      if (!placement) continue;
      const patch: Record<string, unknown> = {};
      for (const [key, { from, to }] of pane.placement)
        if (stillOurs(pane, to, placement[key])) patch[key] = from;
      if (Object.keys(patch).length === 0) continue;
      if (write) write(id, patch, { force: true, [DEFER_PLACEMENT_OWNERS]: owners });
      else store.patchPlacement(id, patch, { force: true });
    }
    const container = parentId === undefined ? undefined : truth.getNode(parentId)?.container;
    if (parentId === undefined || !container) return;
    const config = container.config;
    const back: Record<string, unknown> = {};
    if (isRecord(config))
      for (const [key, { from, to }] of log.config)
        if (samePlacementValue(config[key], to)) back[key] = from;
    if (Object.keys(back).length > 0) store.updateContainerConfig(parentId, back, { force: true });
    if (log.state && Object.is(container.state, log.state.to))
      store.setContainerState(parentId, log.state.from, { force: true });
  }, 'drag-cancel');
  for (const notify of owners) notify();
  trace('layout', `drag canceled: put back [${[...log.panes.keys()]}]`);
  return true;
}
