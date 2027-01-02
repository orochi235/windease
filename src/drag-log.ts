import {
  DEFER_PLACEMENT_OWNERS,
  type DeferredPlacementOptions,
  REFRESH_PLACEMENT_PATCH,
} from './layout/placement-proposal.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { isPlainRecord, sameConfig, samePlacementValue } from './same-config.js';
import { coreOf } from './store/core.js';
import type { MutateOptions, Store } from './store/index.js';
import { captureContainerInstallation } from './store/installation.js';
import { type ConfigWriteOptions, REPLACE_CONFIG } from './store/options.js';
import { isResizePatch } from './store/patches.js';
import { trace } from './trace.js';

interface Answer {
  value: unknown;
}

interface AnswerSlot {
  answer?: Answer | undefined;
  parent?: AnswerSlot;
}

function sharedSlot(slot: AnswerSlot | undefined): AnswerSlot | undefined {
  if (!slot?.parent) return slot;
  // Merge histories can join slots that earlier acknowledgements still reference.
  slot.parent = sharedSlot(slot.parent)!;
  return slot.parent;
}

/** A placement one owner was asked for, and what it put in the store in answer. */
interface Handoff {
  readonly patch: Readonly<Record<string, unknown>>;
  answer?: Record<string, Answer>;
  /** Equivalent repeated proposals share one slot per written key. */
  repeated?: Map<string, AnswerSlot>;
  inferAnswer?: (before: PlacementValue, after: PlacementValue) => void;
  acknowledge?: (placement: Readonly<Record<string, unknown>>) => void;
}

/** A proposal's range in the write history, including repeated unanswered offers. */
interface Offer {
  handoff: Handoff;
  first: number;
  last: number;
  /** The answer this history entry last used for deduplication. */
  answer?: Answer | undefined;
}

/** One value a drag wrote: what to put back, and what the drag last left. */
interface Written {
  from: unknown;
  to: unknown;
  /** Its owner puts the value in the store, possibly later, so the store can lag behind `to`. */
  handoffs?: Offer[] | undefined;
  latest?: Offer | undefined;
}

interface PaneLog {
  lifecycle: Node['lifecycle'];
  placement: Map<string, Written>;
  /** A workspace root's `hints.size`, which it has in place of a placement. */
  hint?: Written | undefined;
  /** Written only to hold its rendered size, which a resize lock lets through. */
  hold: boolean;
}

export const dragResized = Symbol('drag resized');
export const dragPanes = Symbol('drag panes');
export const dragWrites = Symbol('drag write count');
const dragConfig = Symbol('drag config');
const dragState = Symbol('drag state');
const dragContainer = Symbol('drag container installation');
const dragHandoffParent = Symbol('drag handoff parent');

/** Everything one drag has written, so canceling it can put each value back. */
export interface DragLog {
  /** The panes whose extent changed, rather than ones only held in place. */
  readonly [dragResized]: Set<NodeId>;
  readonly [dragPanes]: Map<NodeId, PaneLog>;
  /** The container's whole config, as a grid's `tracks` or a strategy's own number. */
  [dragConfig]: Written | undefined;
  [dragContainer]?: { id: NodeId; installed: () => boolean } | undefined;
  [dragHandoffParent]?: DragLog;
  /** The container's strategy state. */
  [dragState]: Written | undefined;
  /** How many values it has taken, which tells a step that wrote something from one that did not. */
  [dragWrites]: number;
}

export function createDragLog(): DragLog {
  return {
    [dragResized]: new Set(),
    [dragPanes]: new Map(),
    [dragConfig]: undefined,
    [dragState]: undefined,
    [dragWrites]: 0,
  };
}

interface HandoffScope {
  lifecycle: Node['lifecycle'];
  control: object | undefined;
  owner: DragLog | undefined;
  live: { active: boolean };
  /** The last patch handed over, until the store holds a change to one of its keys. */
  unstored?: Handoff['patch'] | undefined;
  onStored?: (stored: boolean) => void;
  onResizeStored?: (stored: boolean) => void;
  releaseAfterResize?: true;
  original?: Readonly<Record<string, unknown>> | undefined;
  observed?: Readonly<Record<string, unknown>> | undefined;
  releasedHistory?: PaneLog['placement'];
}

type Awaiting = {
  panes: Map<NodeId, HandoffScope>;
  settle(id: NodeId): void;
  discard(id: NodeId): void;
};
export const TRACK_PLACEMENT_OFFER = Symbol('track placement offer');

/** Each store's panes handed to an owner by a gesture that still tracks them. */
const awaiting = new WeakMap<Store, Awaiting>();

function settleStored(scope: HandoffScope, stored: boolean): void {
  const { onStored, onResizeStored } = scope;
  delete scope.unstored;
  delete scope.original;
  delete scope.observed;
  delete scope.releasedHistory;
  delete scope.onStored;
  delete scope.onResizeStored;
  delete scope.releaseAfterResize;
  onResizeStored?.(stored);
  onStored?.(stored);
}

type PlacementValue = Readonly<Record<string, unknown>>;

type OfferValues = readonly unknown[];
const NO_OFFERS: OfferValues = [];

function offerValues(offers: readonly Offer[], key: string): OfferValues {
  return offers.flatMap(({ handoff }) => {
    const patch = own(handoff.patch, key);
    const answer = answerFor(handoff, key);
    return answer ? [patch, answer.value] : [patch];
  });
}

function matchesOffer(offers: OfferValues, current: unknown): boolean {
  return offers.some((offered) => samePlacementValue(offered, current));
}

function offerParts(offers: OfferValues, key: string): OfferValues {
  return offers.length
    ? offers.map((value) => own(isPlainRecord(value) ? value : undefined, key))
    : offers;
}

/** The changed owned leaves either match earlier offers only, or answer the latest one. */
function placementAnswer(
  from: unknown,
  offered: unknown,
  baseline: unknown,
  current: unknown,
  earlier = NO_OFFERS,
  latest = NO_OFFERS,
): 0 | 1 | 2 {
  if (samePlacementValue(baseline, current) || samePlacementValue(from, offered)) return 0;
  if (
    isPlainRecord(offered) &&
    (from === undefined || isPlainRecord(from)) &&
    (current === undefined || isPlainRecord(current)) &&
    (baseline === undefined || isPlainRecord(baseline))
  ) {
    let answer: 0 | 1 = 0;
    for (const key of new Set([...Object.keys(offered), ...Object.keys(from ?? {})])) {
      const part = placementAnswer(
        own(from, key),
        own(offered, key),
        own(baseline, key),
        own(current, key),
        offerParts(earlier, key),
        offerParts(latest, key),
      );
      if (part === 2) return 2;
      if (part === 1) answer = 1;
    }
    return answer;
  }
  return matchesOffer(earlier, current) &&
    !samePlacementValue(offered, current) &&
    !matchesOffer(latest, current)
    ? 1
    : 2;
}

function answerToScope(scope: HandoffScope, id: NodeId, placement: PlacementValue): 0 | 1 | 2 {
  const { unstored, original } = scope;
  if (!unstored || !original) return 0;
  const baseline = scope.observed ?? original;
  scope.observed = placement;
  let history = scope.releasedHistory;
  if (isResizePatch(unstored) && !history) {
    let owner = scope.owner;
    while (owner?.[dragHandoffParent]) owner = owner[dragHandoffParent];
    history = owner?.[dragPanes].get(id)?.placement;
  }
  let answer: 0 | 1 = 0;
  for (const [key, offered] of Object.entries(unstored)) {
    const written = history?.get(key);
    const latest = written?.latest;
    const earlier = written?.handoffs?.filter((offer) => offer !== latest);
    const part = placementAnswer(
      own(original, key),
      offered,
      own(baseline, key),
      own(placement, key),
      earlier?.length ? offerValues(earlier, key) : NO_OFFERS,
      latest ? offerValues([latest], key) : NO_OFFERS,
    );
    if (part === 2) return 2;
    if (part === 1) answer = 1;
  }
  return answer;
}

/** The original and current sizes differ on a part this resize owned. */
export function resizePartsChanged(
  log: DragLog,
  id: NodeId,
): (
  before: Readonly<Record<string, unknown>> | undefined,
  after: Readonly<Record<string, unknown>> | undefined,
) => boolean {
  const placement = log[dragPanes].get(id)?.placement;
  if (!placement?.size) return () => true; // Root size lives in hints, with no placement.
  const parts = Array.from(placement, ([key, { from, to }]) => ({ key, from, to }));
  return (before, after) => {
    for (const { key, from, to } of parts) {
      if (placementAnswer(from, to, own(before, key), own(after, key))) return true;
    }
    return false;
  };
}

/**
 * Listen for as long as a gesture tracks any pane of `store`. A stored change only settles what
 * `watchDragAnswers` reports: whether it answers the proposal is the owner's to acknowledge.
 */
function watchAnswers(store: Store): Awaiting {
  const panes: Awaiting['panes'] = new Map();
  const discard = (id: NodeId) => {
    panes.delete(id);
    if (panes.size === 0) {
      awaiting.delete(store);
      for (const off of offs) off();
    }
  };
  const settle = (id: NodeId, stored = false) => {
    const scope = panes.get(id);
    if (!scope) return;
    scope.live.active = false;
    discard(id);
    settleStored(scope, stored);
  };
  const offs = [
    store.events.on('node.placementChanged', ({ id }) => {
      const scope = panes.get(id);
      const node = store.truth.getNode(id);
      if (!scope?.unstored || !scope.original) return;
      if (node?.lifecycle !== scope.lifecycle || !node.membership) {
        settle(id);
        return;
      }
      const answer = answerToScope(scope, id, node.membership.placement);
      if (answer === 1) scope.onResizeStored?.(true);
      else if (answer === 2) {
        if (scope.releaseAfterResize) settle(id, true);
        else settleStored(scope, true);
      }
    }),
    store.events.on('node.unregistered', ({ id }) => settle(id)),
  ];
  const watching = { panes, settle, discard };
  awaiting.set(store, watching);
  return watching;
}

export function releasePlacementHandoff(store: Store, id: NodeId, control: object): void {
  const waiting = awaiting.get(store);
  if (waiting?.panes.get(id)?.control === control) waiting.settle(id);
}

export function releaseDragHandoffs(store: Store, log: DragLog): void {
  const waiting = awaiting.get(store);
  if (!waiting) return;
  for (const [id, handoff] of waiting.panes) {
    let owner: DragLog | undefined = handoff.owner;
    while (owner && owner !== log) owner = owner[dragHandoffParent];
    if (owner !== log) continue;
    if (handoff.onResizeStored) {
      handoff.releaseAfterResize = true;
      handoff.owner = undefined;
      const history = log[dragPanes].get(id)?.placement;
      if (history) handoff.releasedHistory = history;
    } else waiting.settle(id);
  }
}

/** Observe sizes a completed drag's owners have yet to store, using the existing store listener. */
export function watchDragAnswers(
  store: Store,
  log: DragLog,
  report: (id: NodeId, answered: boolean, done: boolean) => void,
): boolean {
  let pending = 0;
  for (const [id, scope] of awaiting.get(store)?.panes ?? []) {
    if (!scope.unstored) continue;
    let owner: DragLog | undefined = scope.owner;
    while (owner && owner !== log) owner = owner[dragHandoffParent];
    if (owner !== log) continue;
    pending++;
    scope.onStored = (answered) => report(id, answered, --pending === 0);
  }
  return pending > 0;
}

/** Transfer completion to the store's outstanding offers, independent of keyboard narration. */
export function watchResizeAnswers(
  store: Store,
  log: DragLog,
  completion: (id: NodeId) => (() => void) | undefined,
): void {
  for (const [id, scope] of awaiting.get(store)?.panes ?? []) {
    if (!scope.unstored) continue;
    let owner: DragLog | undefined = scope.owner;
    while (owner && owner !== log) owner = owner[dragHandoffParent];
    if (owner !== log) continue;
    const report = completion(id);
    if (!report) continue;
    scope.onResizeStored = (answered) => {
      if (answered) queueMicrotask(report);
    };
  }
}

/** Record `patch` as handed to the pane's owner, and watch for what the owner makes of it. */
export function handOff(
  store: Store,
  { id, lifecycle, membership }: Pick<Node, 'id' | 'lifecycle' | 'membership'>,
  patch: Readonly<Record<string, unknown>>,
  owner: DragLog,
  control?: object,
): Handoff {
  let watching = awaiting.get(store);
  const previous = watching?.panes.get(id);
  const live =
    previous?.lifecycle === lifecycle && previous.control === control
      ? previous.live
      : { active: true };
  let rolledBack = false;
  const handoff = proposalHandoff(patch, {
    get active() {
      return live.active && !rolledBack;
    },
  });
  const { journal } = coreOf(store);
  if (journal.keeping) {
    journal.note(awaiting, handoff, () => {
      rolledBack = true;
      if (previous) watching?.panes.set(id, previous);
      else watching?.discard(id);
    });
  }
  watching ??= watchAnswers(store);
  watching.panes.set(id, {
    lifecycle,
    control,
    owner,
    live,
    unstored: patch,
    original: membership?.placement,
  });
  if (previous) {
    journal.finalize(() => {
      if (previous.live !== live) previous.live.active = false;
      settleStored(previous, false);
    });
  }
  return handoff;
}

function proposalHandoff(patch: Handoff['patch'], scope: HandoffScope['live']): Handoff {
  let explicit = false;
  const handoff: Handoff = {
    patch,
    inferAnswer(before, after) {
      if (!scope.active || explicit) return;
      for (const key in patch) {
        if (placementAnswer(own(before, key), patch[key], own(before, key), own(after, key))) {
          record(key, after[key]);
        }
      }
    },
    acknowledge(placement) {
      if (!scope.active || explicit) return;
      explicit = true;
      for (const key in patch) record(key, placement[key]);
    },
  };
  function record(key: string, value: unknown): void {
    handoff.answer ??= Object.create(null);
    const answer = { value };
    handoff.answer![key] = answer;
    const slot = sharedSlot(handoff.repeated?.get(key));
    if (slot) slot.answer = answer;
  }
  return handoff;
}

function answerFor(handoff: Handoff, key: string): Answer | undefined {
  return sharedSlot(handoff.repeated?.get(key))?.answer ?? handoff.answer?.[key];
}

function own(record: Readonly<Record<string, unknown>> | undefined, key: string): unknown {
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
}

/**
 * `ours` with whatever changed between `base` and `theirs` carried over, key by key through plain
 * records. An array, or anything else, is one value.
 */
function rebase(base: unknown, ours: unknown, theirs: unknown): unknown {
  if (samePlacementValue(theirs, base)) return ours;
  if (
    !isPlainRecord(base) ||
    !isPlainRecord(theirs) ||
    !(ours === undefined || isPlainRecord(ours))
  )
    return theirs;
  const keys = new Set([...Object.keys(theirs), ...Object.keys(ours ?? {})]);
  const merged = [...keys].flatMap((key) => {
    const value = rebase(own(base, key), own(ours, key), own(theirs, key));
    return value === undefined ? [] : [[key, value] as const];
  });
  return ours === undefined && merged.length === 0 ? undefined : Object.fromEntries(merged);
}

/** Rebase strategy options as a graph, preserving cycles in merged records. */
function restoreConfig({ from, to }: Written, current: unknown): unknown {
  type Bag = Record<string, unknown>;
  type Copies = Map<unknown, Map<Bag, Map<Bag, Bag>>>;
  let copies: Copies | undefined;
  const merge = (base: unknown, ours: unknown, theirs: unknown): unknown => {
    if (sameConfig(base, theirs)) return ours;
    if (
      !isPlainRecord(base) ||
      !isPlainRecord(theirs) ||
      (ours !== undefined && !isPlainRecord(ours))
    )
      return theirs;
    copies ??= new Map();
    let byBase = copies.get(ours);
    if (!byBase) {
      byBase = new Map();
      copies.set(ours, byBase);
    }
    let byCurrent = byBase.get(base);
    if (!byCurrent) {
      byCurrent = new Map();
      byBase.set(base, byCurrent);
    }
    const existing = byCurrent.get(theirs);
    if (existing) return existing;
    const merged: Bag = {};
    byCurrent.set(theirs, merged);
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours ?? {})])) {
      const value = merge(own(base, key), own(ours, key), own(theirs, key));
      if (value === undefined) continue;
      Object.defineProperty(merged, key, {
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    if (ours === undefined && !Object.keys(merged).length) {
      byCurrent.delete(theirs);
      return undefined;
    }
    return merged;
  };
  return merge(to, from, current);
}

/** Which of the values handed to an owner `current` is, or -1. */
function handedAt(handoffs: readonly Offer[], key: string, current: unknown): number {
  return handoffs.findIndex(({ handoff }) => {
    if (samePlacementValue(handoff.patch[key], current)) return true;
    const answer = answerFor(handoff, key);
    return answer !== undefined && samePlacementValue(answer.value, current);
  });
}

/**
 * Take where a pane now stands as its owner's answer to the last offer of each key it was handed.
 * For a key's move once the owner's own render has committed: React holds a state update made in the
 * commit callback until the event ends, so an owner that snapped the offer has not written it before.
 */
export function settleKeyMove(store: Store, log: DragLog, id: NodeId): void {
  const pane = log[dragPanes].get(id);
  const node = store.truth.getNode(id);
  if (!pane || !node?.membership || node.lifecycle !== pane.lifecycle) return;
  const { placement } = node.membership;
  const moved = [...pane.placement].some(
    ([key, { from, latest }]) => latest && !samePlacementValue(placement[key], from),
  );
  if (!moved) return;
  for (const { latest } of pane.placement.values()) latest?.handoff.acknowledge?.(placement);
}

/** Capture which writes can still explain the drawn position of a pane after a key. */
export function dragMoveStands(
  log: DragLog,
  id: NodeId,
  parentId: NodeId | undefined,
): (store: Store) => boolean {
  const state = log[dragState];
  const pane = log[dragPanes].get(id);
  const placements = [...(pane?.placement ?? [])];
  return (store) => {
    if (!state && placements.length === 0) return false;
    const node = store.truth.getNode(id);
    if (!node || node.membership?.parentId !== parentId) return false;
    if (
      state &&
      (parentId === undefined ||
        !Object.is(store.truth.getNode(parentId)?.container?.state, state.to))
    )
      return false;
    if (pane && node.lifecycle !== pane.lifecycle) return false;
    return placements.every(([key, { to, handoffs }]) => {
      const current = node.membership?.placement[key];
      return handoffs ? handedAt(handoffs, key, current) >= 0 : samePlacementValue(current, to);
    });
  };
}

/**
 * What to put back over `current`: everything the drag wrote returns to what it was, and
 * everything else in it stays. The one rule for whose a value is, for a step that starts from
 * `current` as for a cancel. The drag's own values are the last it wrote or, where an owner
 * writes them, any it handed over and the owner's answer, or nothing yet.
 */
function restoreOfferedParts(from: unknown, current: unknown, offers: OfferValues): unknown {
  if (samePlacementValue(from, current) || matchesOffer(offers, current)) return from;
  if (!isPlainRecord(current) || (from !== undefined && !isPlainRecord(from))) return current;
  const keys = new Set([...Object.keys(current), ...Object.keys(from ?? {})]);
  const entries = [...keys].flatMap((key) => {
    const value = restoreOfferedParts(own(from, key), own(current, key), offerParts(offers, key));
    return value === undefined ? [] : [[key, value] as const];
  });
  return from === undefined && !entries.length ? undefined : Object.fromEntries(entries);
}

function putBack(written: Written, key: string, current: unknown): unknown {
  const { from, to, handoffs } = written;
  if (!handoffs) return rebase(to, from, current);
  if (samePlacementValue(current, from) || handedAt(handoffs, key, current) >= 0) return from;
  return restoreOfferedParts(from, current, offerValues(handoffs, key));
}

/** Add a write to those before it. One that started from an app's value is put back to that. */
function chain(seen: Written | undefined, key: string, next: Written): Written {
  if (!seen) return next;
  const from = putBack(seen, key, next.from);
  if (!next.handoffs) return { from, to: next.to };
  let { handoffs, latest } = seen;
  if (!handoffs && !samePlacementValue(from, next.from)) {
    // A newly controlled pane can still hold the value the drag wrote directly.
    const direct = { [key]: next.from };
    const answer = { value: next.from };
    handoffs = [
      { handoff: { patch: direct, answer: { [key]: answer } }, first: 0, last: 0, answer },
    ];
    latest = handoffs[0];
  }
  if (handoffs) {
    const at = handedAt(handoffs, key, next.from);
    const landed = handoffs[at];
    if (landed) {
      // An earlier offer can still land if it was repeated after this one first appeared.
      if (at > 0) handoffs = handoffs.filter((offer) => offer.last >= landed.first);
    } else if (!samePlacementValue(seen.from, next.from)) {
      handoffs = undefined;
      latest = undefined;
    }
  }
  if (next.handoffs) {
    const history = handoffs ? [...handoffs] : [];
    handoffs = history;
    const offset = (latest?.last ?? -1) + 1;
    const combine = (offer: Offer, index: number) => {
      const { handoff, first, last, answer } = offer;
      const duplicate = history.findIndex((earlier, i) => {
        if (i === index || !samePlacementValue(earlier.handoff.patch[key], handoff.patch[key]))
          return false;
        const other = answerFor(earlier.handoff, key);
        return answer && other ? samePlacementValue(answer.value, other.value) : answer === other;
      });
      if (duplicate < 0) {
        history[index] = offer;
        if (!latest || latest.last <= last) latest = offer;
        return false;
      }
      const earlier = history[duplicate]!;
      const previous = earlier.handoff;
      previous.repeated ??= new Map();
      const slot = sharedSlot(previous.repeated.get(key)) ?? { answer };
      previous.repeated.set(key, slot);
      handoff.repeated ??= new Map();
      const joined = sharedSlot(handoff.repeated.get(key));
      if (joined && joined !== slot) joined.parent = slot;
      handoff.repeated.set(key, slot);
      const combined = {
        handoff: last >= earlier.last ? handoff : previous,
        first: Math.min(earlier.first, first),
        last: Math.max(earlier.last, last),
        answer: slot.answer,
      };
      history[Math.min(duplicate, index)] = combined;
      if (index < history.length) history.splice(Math.max(index, duplicate), 1);
      if (!latest || latest.last <= combined.last) latest = combined;
      return duplicate < index;
    };

    // Keep entries in first-offered order. Recheck those whose answers have
    // changed since the last write, then merge the new offers.
    for (let index = 0; index < history.length; index++) {
      const offer = history[index]!;
      const answer = answerFor(offer.handoff, key);
      if (answer !== offer.answer && combine({ ...offer, answer }, index)) index--;
    }
    for (const { handoff, first, last } of next.handoffs) {
      combine(
        { handoff, first: first + offset, last: last + offset, answer: answerFor(handoff, key) },
        history.length,
      );
    }
  }
  return { from, to: next.to, handoffs, latest };
}

function note(into: Map<string, Written>, key: string, next: Written): void {
  into.set(key, chain(into.get(key), key, next));
}

function paneOf(log: DragLog, id: NodeId, lifecycle: Node['lifecycle']): PaneLog {
  let pane = log[dragPanes].get(id);
  if (!pane) {
    pane = { lifecycle, placement: new Map(), hold: true };
    log[dragPanes].set(id, pane);
  }
  return pane;
}

export function logPlacement(
  log: DragLog,
  id: NodeId,
  lifecycle: Node['lifecycle'],
  before: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
  how: { handoff?: Handoff; hold: boolean },
): void {
  const pane = paneOf(log, id, lifecycle);
  pane.hold &&= how.hold;
  log[dragWrites]++;
  const latest = how.handoff && { handoff: how.handoff, first: 0, last: 0 };
  const handoffs = latest && [latest];
  for (const [key, to] of Object.entries(patch))
    note(pane.placement, key, { from: own(before, key), to, handoffs, latest });
}

export function logHint(
  log: DragLog,
  { id, lifecycle, hints }: Pick<Node, 'id' | 'lifecycle' | 'hints'>,
  to: NodeHints['size'],
  hold: boolean,
  store: Store,
): void {
  const journal = coreOf(store).journal;
  if (journal.keeping) {
    noteDragTotals(journal, log);
    noteDragPane(journal, log, id);
  }
  const pane = paneOf(log, id, lifecycle);
  pane.hold &&= hold;
  log[dragWrites]++;
  pane.hint = chain(pane.hint, 'size', { from: hints?.size, to });
  if (!hold) log[dragResized].add(id);
}

export function logDragContainer(log: DragLog, store: Store, node: Node): void {
  log[dragContainer] = { id: node.id, installed: captureContainerInstallation(store, node) };
}

/** Whether the gesture left strategy-owned writes in its original container. */
export function dragStrategyChanged(
  store: Store,
  parentId: NodeId | undefined,
  log: DragLog,
): boolean {
  const installation = log[dragContainer]?.installed;
  const node = parentId === undefined ? undefined : store.truth.getNode(parentId);
  if (!node?.container || !installation?.()) return false;
  const { config, state } = node.container;
  const configWrite = log[dragConfig];
  const stateWrite = log[dragState];
  return (
    (configWrite !== undefined && !sameConfig(config, restoreConfig(configWrite, config))) ||
    (stateWrite !== undefined &&
      Object.is(state, stateWrite.to) &&
      !sameConfig(state, stateWrite.from))
  );
}

export function logConfig(log: DragLog, from: unknown, to: unknown): void {
  log[dragWrites]++;
  const previous = log[dragConfig];
  log[dragConfig] = { from: previous ? restoreConfig(previous, from) : from, to };
}

export function logState(log: DragLog, from: unknown, to: unknown): void {
  log[dragWrites]++;
  // State is the strategy's own, so it is never taken apart: it is the drag's whole, or an app's.
  const state = log[dragState];
  log[dragState] = { from: state && Object.is(state.to, from) ? state.from : from, to };
}

type Journal = ReturnType<typeof coreOf>['journal'];

/** A gesture's ownership records roll back with the values they describe. */
export function noteDragWrite(store: Store, into: Set<NodeId>, id: NodeId): void {
  if (into.has(id)) return;
  const journal = coreOf(store).journal;
  if (journal.keeping) journal.note(into, id, () => into.delete(id));
  into.add(id);
}

function noteDragTotals(journal: Journal, log: DragLog): void {
  const writes = log[dragWrites];
  const installation = log[dragContainer];
  const config = log[dragConfig];
  const state = log[dragState];
  journal.note(log, dragWrites, () => {
    log[dragWrites] = writes;
    log[dragContainer] = installation;
    log[dragConfig] = config;
    log[dragState] = state;
  });
}

function noteDragPane(journal: Journal, log: DragLog, id: NodeId): void {
  const panes = log[dragPanes];
  const seen = panes.get(id);
  const prior = seen && { ...seen, placement: new Map(seen.placement) };
  const resized = log[dragResized].has(id);
  journal.note(panes, id, () => {
    if (prior) panes.set(id, prior);
    else panes.delete(id);
    if (resized) log[dragResized].add(id);
    else log[dragResized].delete(id);
  });
}

/** Add a step that landed to the drag it belongs to. */
export function mergeDragLog(into: DragLog, step: DragLog, store?: Store): void {
  const journal = store && coreOf(store).journal;
  if (journal?.keeping) {
    noteDragTotals(journal, into);
    for (const id of step[dragPanes].keys()) noteDragPane(journal, into, id);
    for (const id of step[dragResized]) {
      if (!step[dragPanes].has(id)) noteDragPane(journal, into, id);
    }
  }
  // A pane replaced since the last step keeps nothing of what was written to the old one.
  for (const [id, { lifecycle }] of step[dragPanes]) {
    const seen = into[dragPanes].get(id);
    if (!seen || seen.lifecycle === lifecycle) continue;
    into[dragPanes].delete(id);
    into[dragResized].delete(id);
  }
  for (const id of step[dragResized]) into[dragResized].add(id);
  const writes = into[dragWrites] + step[dragWrites];
  if (into !== step) step[dragHandoffParent] = into;
  for (const [id, pane] of step[dragPanes]) {
    const seen = into[dragPanes].get(id);
    if (!seen) {
      into[dragPanes].set(id, pane);
      continue;
    }
    seen.hold &&= pane.hold;
    for (const [key, written] of pane.placement) note(seen.placement, key, written);
    if (pane.hint) seen.hint = chain(seen.hint, 'size', pane.hint);
  }
  const installation = step[dragContainer];
  const prior = into[dragContainer];
  if (installation) {
    if (!prior || prior.id !== installation.id || !prior.installed()) {
      into[dragConfig] = undefined;
      into[dragState] = undefined;
    }
    into[dragContainer] = installation;
  }
  if (step[dragConfig]) logConfig(into, step[dragConfig].from, step[dragConfig].to);
  if (step[dragState]) logState(into, step[dragState].from, step[dragState].to);
  into[dragWrites] = writes;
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
  const panes = logs.flatMap((log) => {
    const pane = log[dragPanes].get(node.id);
    return pane?.lifecycle === node.lifecycle ? [pane] : [];
  });
  if (panes.length === 0) return captured;
  const next: Record<string, unknown> = { ...captured };
  for (const key of keys) {
    let written: Written | undefined;
    for (const pane of panes) {
      const step = node.membership ? pane.placement.get(key) : pane.hint;
      if (step) written = chain(written, key, step);
    }
    const current = node.membership ? node.membership.placement[key] : node.hints?.size;
    if (written) {
      const back = putBack(written, key, current);
      if (back !== undefined || key in captured) next[key] = back;
    } else if (!samePlacementValue(along(current), along(captured[key]))) next[key] = current;
  }
  return next as T;
}

type WritePlacement = (
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: MutateOptions & DeferredPlacementOptions,
) => void;

function restorePane(node: Node, pane: PaneLog, placement = node.membership?.placement) {
  const now = node.hints?.size;
  const size = pane.hint ? (putBack(pane.hint, 'size', now) as NodeHints['size']) : now;
  const patch: Record<string, unknown> = {};
  if (placement) {
    for (const [key, written] of pane.placement) {
      const current = own(placement, key);
      const back = putBack(written, key, current);
      // An owner that has yet to answer can still commit what it was handed.
      const pending = written.handoffs && samePlacementValue(back, written.from);
      if (pending || !samePlacementValue(back, current)) {
        Object.defineProperty(patch, key, {
          value: back,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
    }
  }
  return { size, restoreSize: !samePlacementValue(size, now), patch };
}

/**
 * Put back everything a canceled drag wrote, in one transaction. A value that is
 * no longer what the drag left belongs to whoever changed it, and stays. Returns
 * false, having written nothing, when a lock taken since the press forbids it.
 */
export function restoreDrag(
  store: Store,
  parentId: NodeId | undefined,
  log: DragLog,
  write?: WritePlacement,
): boolean {
  const truth = store.truth;
  const installation = log[dragContainer];
  const sameContainer = () =>
    !installation || (installation.id === parentId && installation.installed());
  if (
    parentId !== undefined &&
    sameContainer() &&
    (!truth.getNode(parentId) || truth.isLocked(parentId, 'arrange'))
  )
    return false;
  const live = (id: NodeId, pane: PaneLog) => {
    const node = truth.getNode(id);
    return node?.lifecycle === pane.lifecycle && node.membership?.parentId === parentId
      ? node
      : undefined;
  };
  for (const [id, pane] of log[dragPanes]) {
    if (pane.hold || !truth.isLocked(id, 'resize')) continue;
    const node = live(id, pane);
    if (!node) continue;
    const { restoreSize, patch } = restorePane(node, pane);
    if (restoreSize || isResizePatch(patch)) return false;
  }

  const owners: (() => void)[] = [];
  store.transact(() => {
    for (const [id, pane] of log[dragPanes]) {
      const node = live(id, pane);
      if (!node) continue;
      const { size, restoreSize, patch } = restorePane(node, pane);
      if (restoreSize) store.setHints(id, { size });
      if (Object.keys(patch).length === 0) continue;
      if (write) {
        write(id, patch, {
          force: true,
          [DEFER_PLACEMENT_OWNERS]: owners,
          [REFRESH_PLACEMENT_PATCH]: (placement) => restorePane(node, pane, placement).patch,
        });
      } else store.patchPlacement(id, patch, { force: true });
    }
    const container = parentId === undefined ? undefined : truth.getNode(parentId)?.container;
    if (parentId === undefined || !container || !sameContainer()) return;
    if (log[dragConfig]) {
      const now = container.config;
      const back = restoreConfig(log[dragConfig], now);
      if (!sameConfig(now, back)) {
        const options: ConfigWriteOptions = { force: true, [REPLACE_CONFIG]: true };
        store.updateContainerConfig(parentId, back, options);
      }
    }
    if (log[dragState] && Object.is(container.state, log[dragState].to))
      store.setContainerState(parentId, log[dragState].from, { force: true });
  }, 'drag-cancel');
  for (const notify of owners) notify();
  trace('layout', `drag canceled: put back [${[...log[dragPanes].keys()]}]`);
  return true;
}

export function undoDrag(
  store: Store,
  parentId: NodeId | undefined,
  log: DragLog,
  write?: WritePlacement,
): boolean {
  const restored = restoreDrag(store, parentId, log, write);
  if (restored) releaseDragHandoffs(store, log);
  return restored;
}
