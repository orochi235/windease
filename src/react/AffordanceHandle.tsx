import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { affectsResizeLocked } from '../container-host/placement.js';
import {
  createDragLog,
  type DragLog,
  dragMoveStands,
  dragPanes,
  dragResized,
  dragStrategyChanged,
  mergeDragLog,
  releaseDragHandoffs,
  resizePartsChanged,
  settleKeyMove,
  TRACK_PLACEMENT_OFFER,
  undoDrag,
  watchDragAnswers,
  watchResizeAnswers,
} from '../drag-log.js';
import { elementFrame, layoutArrow } from '../element-frame.js';
import { changeStands } from '../errors.js';
import { type PointerSession, startPointerSession } from '../gesture-dom.js';
import {
  type Affordance,
  accessibleName,
  captureSeam,
  commitBury,
  destroyBlockedBy,
  type LayoutEvent,
  type NodeId,
  type Rect,
  type SeamCapture,
  type StrategyRegistry,
  trackBury,
} from '../index.js';
import { desktopResizeAnchor, desktopResizeEdge } from '../layout/desktop/resize-edge.js';
import { type EndpointResize, RESIZE_ENDPOINT } from '../layout/placement-proposal.js';
import {
  captureSeamInParent,
  coordinatedSeamWriter,
  isBuryEndpoint,
  restorableSeam,
} from '../layout/seam-bury.js';
import { STRIP_REACH_PROBE } from '../layout/strip/reach.js';
import type { LifecycleCap } from '../node.js';
import { samePlacementValue } from '../same-config.js';
import { type ClientPoint, type ScreenPoint, screenDelta, screenPoint } from '../space.js';
import { type Store, whenTransactionSettles } from '../store/index.js';
import { captureContainerStrategy } from '../store/installation.js';
import { RESIZE_PLACEMENT_KEYS } from '../store/patches.js';
import { trace } from '../trace.js';
import { buryArmed, hitArea, raiseOnPress } from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import {
  affectedPanes,
  buryActionOf,
  matchesParticipants,
  type PressStrategy,
  resolvedStrategy,
  samePressStrategy,
  signaturesMatch,
} from './press-binding.js';
import { useOptionalStrategyRegistry } from './strategies.js';
import type { ContainerLayout } from './useContainerLayout.js';
import { useGesture } from './useGesture.js';

export type WritePlacement = ContainerLayout['writePlacement'];

function travelKeys(travel: NonNullable<Affordance['travel']>): string {
  return [travel.x && 'ArrowLeft ArrowRight', travel.y && 'ArrowUp ArrowDown']
    .filter(Boolean)
    .join(' ');
}

/** The physical key, which Shift or NumLock can rename between its keydown and its keyup. */
function keyOf(e: ReactKeyboardEvent): string {
  return e.code || e.key;
}

interface ResizeParticipants {
  store: Store;
  kind: Affordance['kind'];
  affordanceId: string;
  parentId: NodeId | undefined;
  /** Whether the parent is still registered, and laid out by the strategy it had. */
  isInstalled: () => boolean;
  /** What the host resolved that strategy to. */
  strategy: PressStrategy | undefined;
  /** What a push past the clamp does. Unset until the seam first offers one. */
  buryAction: ReturnType<typeof buryActionOf>;
  affected: ReturnType<typeof affectedPanes>;
}

interface AffordancePress extends ResizeParticipants {
  session: PointerSession;
  /** Lets the browser drag and select text again. */
  /** Whether a sample has moved or resized anything yet. */
  wrote: boolean;
  target: HTMLDivElement;
  origin?: LayoutEvent['payload']['press'];
}

const alwaysInstalled = () => true;

/** The panes a gesture found, and what it has done to them. */
interface HeldSizes {
  /** What a hiding bury restores. */
  before: SeamCapture;
  written: Set<NodeId>;
  held: Set<NodeId>;
  /** Written panes whose owner puts the size in the store later, on its own. */
  handedOff: Set<NodeId>;
  /** The row as the last key step left it, or null while there is none to compare. */
  settled: SeamCapture | null;
}

/** What a gesture has resized and not yet reported. */
interface ResizeReport {
  store: Store;
  parentId: NodeId | undefined;
  affordanceId: string;
  log: DragLog;
  affordance: Affordance;
  baseline: SeamCapture;
  wrote: Set<NodeId>;
  /** Sizes the strategy keeps for itself changed, as a grid's tracks do. */
  strategyChanged: boolean;
}

function emitResize({
  store,
  parentId,
  affordanceId,
  log,
  wrote,
  affordance,
  baseline,
  strategyChanged,
}: ResizeReport): void {
  const resized = log[dragResized];
  const current = captureSeamInParent(store, affordance, parentId);
  // A pane registered again under the same id is not the one the gesture wrote.
  const here = (id: NodeId) => {
    const node = store.truth.getNode(id);
    return (
      !sameSize(baseline, current, id) &&
      resizePartsChanged(log, id)(baseline.get(id), current.get(id)) &&
      node !== undefined &&
      node.membership?.parentId === parentId &&
      node.lifecycle === log[dragPanes].get(id)?.lifecycle
    );
  };
  const changed = [...resized].filter(here);
  const held = [...wrote].filter((id) => !resized.has(id) && here(id));
  if (
    !changed.length &&
    !held.length &&
    (!strategyChanged || !dragStrategyChanged(store, parentId, log))
  )
    return;
  emitResizeEvent(store, parentId, affordanceId, changed, held);
}

function emitResizeEvent(
  store: Store,
  parentId: NodeId | undefined,
  affordanceId: string,
  resized: NodeId[],
  held: NodeId[],
): void {
  trace('layout', `seam ${affordanceId} resized [${resized}], held [${held}]`);
  store.events.emit('seam.resized', {
    affordanceId,
    parentId: parentId ?? null,
    resized,
    held,
  });
}

/** Keep only the answering pane's baseline and ownership after the gesture ends. */
function lateResize({ store, parentId, affordanceId, log, wrote }: ResizeReport, id: NodeId) {
  const resized = log[dragResized].has(id);
  if (!resized && !wrote.has(id)) return undefined;
  const lifecycle = log[dragPanes].get(id)?.lifecycle;
  const read = () => {
    const node = store.truth.getNode(id);
    if (!node || node.lifecycle !== lifecycle || node.membership?.parentId !== parentId)
      return undefined;
    return node.membership?.placement ?? { size: node.hints?.size };
  };
  let before = read();
  if (!before) return undefined;
  const changed = resizePartsChanged(log, id);
  return () => {
    const prior = before;
    const after = read();
    if (
      !prior ||
      !after ||
      !RESIZE_PLACEMENT_KEYS.some((key) => !samePlacementValue(prior[key], after[key]))
    )
      return;
    if (!changed(prior, after)) return;
    before = after;
    emitResizeEvent(store, parentId, affordanceId, resized ? [id] : [], resized ? [] : [id]);
  };
}

/** A key's move of a pane, from where its handle was. */
interface KeyMove {
  x: number;
  y: number;
  /** Whether the pane is still where the key put it. A controlled one may take a while to be. */
  stands: (store: Store) => boolean;
  /** What to announce, once the move is drawn. */
  message?: string;
}

function sameSize(a: SeamCapture, b: SeamCapture, id: NodeId): boolean {
  const was = a.get(id);
  const now = b.get(id);
  for (const key of RESIZE_PLACEMENT_KEYS) {
    if (!samePlacementValue(was?.[key], now?.[key])) return false;
  }
  return true;
}

/** Tracks whether a write may still be waiting for the browser to paint it. */
function createPaintWatch() {
  let frames = 0;
  let ticking = false;
  // Styles are computed after a frame's callbacks, so the write is drawn by the second.
  const tick = () => {
    frames -= 1;
    ticking = frames > 0;
    if (ticking) requestAnimationFrame(tick);
  };
  return {
    wrote() {
      frames = 2;
      if (ticking || typeof requestAnimationFrame !== 'function') return;
      ticking = true;
      requestAnimationFrame(tick);
    },
    pending: () => frames > 0,
  };
}

/** Whole pixels, or finer where the whole range is under one and would read as none. */
function ariaValue(value: number, { valueMin, valueMax }: NonNullable<Affordance['bounds']>) {
  const range = valueMax - valueMin;
  if (!(range > 0 && range < 1)) return Math.round(value);
  return Number(value.toFixed(Math.min(20, Math.ceil(-Math.log10(range)) + 1)));
}

function resizeParticipants(
  store: Store,
  affordance: Affordance,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): ResizeParticipants {
  return {
    store,
    kind: affordance.kind,
    affordanceId: affordance.id,
    parentId,
    isInstalled:
      parentId === undefined ? alwaysInstalled : captureContainerStrategy(store, parentId),
    strategy: resolvedStrategy(store, parentId, registry),
    buryAction: buryActionOf(affordance),
    affected: affectedPanes(store.truth, affordance),
  };
}

function samePress(
  held: ResizeParticipants,
  store: Store,
  affordance: Affordance,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): boolean {
  const action = buryActionOf(affordance);
  if (
    held.store !== store ||
    held.affordanceId !== affordance.id ||
    held.kind !== affordance.kind ||
    held.parentId !== parentId ||
    !held.isInstalled() ||
    !samePressStrategy(held.strategy, resolvedStrategy(store, parentId, registry)) ||
    !signaturesMatch(held.buryAction, action)
  )
    return false;
  return matchesParticipants(store.truth, affordance, held.affected);
}

export interface AffordanceHandleProps {
  affordance: Affordance;
  dispatch: ContainerLayout['dispatchAffordance'];
  store: Store;
  parentId?: NodeId | undefined;
  trackRect: Rect;
  /** How far `trackRect` is drawn from the track a strategy sees, while it is stuck. */
  trackShift: { x: number; y: number };
  hitPad: number;
  keyStep: number;
  tabStop: boolean;
  label: string | undefined;
  onActiveChange: (active: boolean, finalResize?: boolean, writes?: ReadonlySet<NodeId>) => void;
  canBury?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  canCommitBury?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  onBuryArmChange: (victimId: NodeId | null) => void;
  writePlacement: WritePlacement | undefined;
  childRect?: Rect | undefined;
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
  /** Whether the store still holds what this handle was rendered from. */
  isLive: () => boolean;
}

export function AffordanceHandle({
  affordance,
  dispatch: dispatchAffordance,
  store,
  parentId,
  trackRect,
  trackShift,
  hitPad,
  keyStep,
  tabStop,
  label,
  onActiveChange,
  onBuryArmChange,
  canBury,
  canCommitBury,
  writePlacement,
  childRect,
  clipHitArea,
  isLive,
}: AffordanceHandleProps) {
  const registry = useOptionalStrategyRegistry();
  const { padX, padY, outerStyle, innerStyle } = hitArea(
    affordance,
    hitPad,
    undefined,
    clipHitArea,
  );
  const last = useRef<ScreenPoint | null>(null);
  const edgeGrabOffset = useRef<LayoutEvent['payload']['edgeGrabOffset']>(undefined);
  const grabOffset = useRef({ x: 0, y: 0 });
  // Only for a handle that moves its pane: a seam's grip is an offset from its line.
  const handleGrabRatioY = useRef<number | undefined>(undefined);
  // Screen pixels per layout pixel, read once per gesture: a view that zooms
  // mid-drag is not something a pointer delta can be reconciled against.
  const grabRatio = useRef<{ x: number; y: number } | null>(null);
  const overshoot = useRef<number | null>(null);
  const pointer = useRef<AffordancePress | null>(null);
  // Taken when the gesture begins, before it writes anything.
  const captured = useRef<HeldSizes | null>(null);
  // Reused, since a drag dispatches once per pointer sample.
  const [stepWrites] = useState(() => new Set<NodeId>());
  const [paint] = useState(createPaintWatch);
  const unreported = useRef<ResizeReport | null>(null);
  const keyMoveLog = useRef<DragLog | null>(null);
  const discardReport = useCallback(() => {
    const report = unreported.current;
    unreported.current = null;
    if (report) releaseDragHandoffs(report.store, report.log);
  }, []);
  const finishKeyMove = useCallback(() => {
    if (keyMoveLog.current) releaseDragHandoffs(store, keyMoveLog.current);
    keyMoveLog.current = null;
  }, [store]);
  // What this keyboard gesture has reported, since a hiding bury then puts those sizes back.
  const reportedKeys = useRef<ResizeReport | null>(null);
  const keyboardRestoreLog = useRef<DragLog | null>(null);
  // A listener can end the gesture while a step lands. That step is logged once it has, so the
  // report waits for it.
  const landing = useRef<'no' | 'landing' | 'report due'>('no');
  const reportResize = useCallback(() => {
    if (landing.current !== 'no') {
      landing.current = 'report due';
      return;
    }
    const report = unreported.current;
    unreported.current = null;
    if (!report) return;
    if (report.log[dragResized].size === 0 && !report.wrote.size && !report.strategyChanged) {
      releaseDragHandoffs(report.store, report.log);
      return;
    }
    watchResizeAnswers(report.store, report.log, (id) => lateResize(report, id));
    if (keyboardPress.current) {
      const before = reportedKeys.current;
      if (before) {
        mergeDragLog(before.log, report.log);
        for (const id of report.wrote) before.wrote.add(id);
        before.strategyChanged ||= report.strategyChanged;
      } else {
        reportedKeys.current = { ...report, wrote: new Set(report.wrote) };
      }
    }
    try {
      emitResize(report);
    } finally {
      if (!keyboardPress.current) releaseDragHandoffs(report.store, report.log);
    }
  }, []);
  const bury = affordance.bury;
  const hides = bury?.action === 'hide';
  const keyboardArm = useRef<{
    store: Store;
    id: NodeId;
    lifecycle: LifecycleCap | undefined;
  } | null>(null);
  const keyboardPress = useRef<ResizeParticipants | null>(null);
  const isCurrentKeyboardArm = useCallback(
    (id: NodeId) => {
      const armed = keyboardArm.current;
      return (
        armed?.store === store &&
        armed.id === id &&
        armed.lifecycle === store.truth.getNode(id)?.lifecycle
      );
    },
    [store],
  );
  const capture = useCallback(() => {
    // Kept for a seam that cannot hide yet: its container may allow it mid-drag.
    if (affordance.bounds && captured.current === null) {
      captured.current = {
        before: captureSeam(store, affordance),
        written: new Set(),
        held: new Set(),
        handedOff: new Set(),
        settled: null,
      };
    }
  }, [store, affordance]);
  const resizes = affordance.bounds !== undefined || affordance.kind.startsWith('resize-');
  const dispatch = useCallback(
    (
      event: LayoutEvent,
      delta = 0,
      permits?: (live: Affordance | undefined) => boolean,
      step?: DragLog,
    ) => {
      const written = captured.current?.written;
      const retreat = delta * (overshoot.current ?? 0) < 0;
      stepWrites.clear();
      const report: ResizeReport = unreported.current ?? {
        store,
        parentId,
        affordanceId: affordance.id,
        affordance,
        baseline: resizes ? captureSeam(store, affordance) : new Map(),
        log: createDragLog(),
        wrote: new Set(),
        strategyChanged: false,
      };
      unreported.current = report;
      const held = captured.current?.held;
      const nested = landing.current !== 'no';
      if (!nested) landing.current = 'landing';
      let strategyChanged = false;
      try {
        strategyChanged =
          dispatchAffordance(event, stepWrites, held, permits, undefined, step ?? report.log) ===
          true;
        if (strategyChanged && resizes) report.strategyChanged = true;
        for (const ids of [stepWrites, held ?? []]) for (const id of ids) report.wrote.add(id);
      } finally {
        if (step && resizes) mergeDragLog(report.log, step);
        if (!nested) {
          const due = (landing.current as string) === 'report due';
          landing.current = 'no';
          if (due) reportResize();
        }
      }
      const resized = strategyChanged || stepWrites.size > 0;
      if (retreat && resized) {
        // Once a reverse move resizes a pane, the seam has left the clamp.
        // A stepped move that writes nothing still unwinds overshoot normally.
        overshoot.current = 0;
      }
      if (written) for (const id of stepWrites) written.add(id);
      return resized;
    },
    [dispatchAffordance, stepWrites, store, parentId, affordance, reportResize, resizes],
  );

  const permitsBury = (id: NodeId) =>
    (parentId === undefined ||
      (store.truth.getNode(id)?.membership?.parentId === parentId &&
        !store.truth.isLocked(parentId, 'arrange'))) &&
    !affectsResizeLocked(store, affordance.affects) &&
    (hides ? !store.truth.isLocked(id, 'hide') : destroyBlockedBy(store.truth, id) === null) &&
    (canBury?.(affordance, id) ?? true);
  const [gesture, { armed: armedId, message }] = useGesture<NodeId>({
    name: `seam ${affordance.id}`,
    // Hiding destroys nothing, so a destroy lock does not refuse it.
    permits: permitsBury,
    commit: (victim) => {
      if (!bury) return false;
      if (victim !== bury.atMin && victim !== bury.atMax) return false;
      if (!store.truth.getNode(victim)) return false;
      if (!permitsBury(victim)) return false;
      if (canCommitBury) {
        if (!canCommitBury(affordance, victim)) return false;
      } else if (!canBury && !isBuryEndpoint(affordance.bounds, bury, victim)) return false;
      const restoring = keyboardRestoreLog.current;
      const write: Parameters<typeof commitBury>[4] = writePlacement
        ? coordinatedSeamWriter((id, patch, opts) => {
            const tracked = restoring ? { ...opts, [TRACK_PLACEMENT_OFFER]: restoring } : opts;
            writePlacement(id, patch, affordance.id, tracked);
          })
        : undefined;
      const capture = captured.current;
      // Asked here, once every listener the release or the key could reach has run.
      const logs = [reportedKeys.current?.log, unreported.current?.log].filter((log) => !!log);
      return commitBury(
        store,
        affordance,
        victim,
        capture ? restorableSeam(store, affordance, capture.before, logs) : undefined,
        write,
        capture?.written,
        capture?.held,
      );
    },
    settle: (done) => whenTransactionSettles(store, done),
    describe: (victim) =>
      `${accessibleName(store.published, victim)} will ${hides ? 'hide' : 'close'}. ${pointer.current ? 'Release' : 'Press Enter'} to confirm, Escape to cancel.`,
    onArm: onBuryArmChange,
    onEnd: () => {
      overshoot.current = null;
      captured.current = null;
      keyboardArm.current = null;
      keyboardPress.current = null;
      const reported = reportedKeys.current;
      reportedKeys.current = null;
      if (!reported) return;
      releaseDragHandoffs(reported.store, reported.log);
    },
  });
  // A keyboard gesture begins on its first step; a pointer one on the press.
  const ensureBegun = useCallback(() => {
    if (!gesture.state().active) gesture.begin();
  }, [gesture]);

  const endGesture = useCallback(
    (commit: boolean, reason: string): boolean => {
      if (commit) return gesture.release();
      gesture.cancel(reason);
      return false;
    },
    [gesture],
  );

  const revalidateKeyboardPress = useCallback(() => {
    const held = keyboardPress.current;
    if (!held) return true;
    if (!samePress(held, store, affordance, parentId, registry)) {
      endGesture(false, 'resize participants changed');
      return false;
    }
    // Focus alone does not end a keyboard gesture, so the app can resize these
    // panes between two keys. What came before that is no longer what to restore.
    const sizes = captured.current;
    if (!sizes?.settled) return true;
    const { settled, written, held: pinned, handedOff } = sizes;
    const now = captureSeam(store, affordance);
    const ids = [...((affordance.affects ?? []) as readonly NodeId[]), ...written, ...pinned];
    if (ids.every((id) => handedOff.has(id) || sameSize(settled, now, id))) return true;
    endGesture(false, 'panes resized outside the gesture');
    return false;
  }, [store, affordance, parentId, registry, endGesture]);
  const beginKeyboardPress = useCallback(() => {
    ensureBegun();
    keyboardPress.current ??= resizeParticipants(store, affordance, parentId, registry);
    capture();
  }, [ensureBegun, store, affordance, parentId, registry, capture]);
  /** Dispatch one key's step and return its affordance before the write. */
  const stepKeyboard = useCallback(
    (event: LayoutEvent, delta = 0, step?: DragLog) => {
      beginKeyboardPress();
      const sizes = captured.current;
      const was = sizes && captureSeam(store, affordance);
      if (sizes) sizes.settled = null;
      let accepted: Affordance | undefined;
      try {
        dispatch(
          event,
          delta,
          (live) => {
            const press = keyboardPress.current;
            if (live && press && samePress(press, store, live, parentId, registry)) {
              accepted = live;
              return true;
            }
            endGesture(false, 'resize participants changed');
            return false;
          },
          step,
        );
      } catch (error) {
        endGesture(false, 'resize dispatch failed');
        throw error;
      }
      if (sizes && was && captured.current === sizes) {
        const now = captureSeam(store, affordance);
        for (const id of stepWrites) if (sameSize(was, now, id)) sizes.handedOff.add(id);
        sizes.settled = now;
      }
      return accepted;
    },
    [beginKeyboardPress, store, affordance, parentId, registry, dispatch, endGesture, stepWrites],
  );

  const advanceBury = useCallback(
    (live: Affordance, delta: number, byPointer = false) => {
      const { bounds: b, bury, buryTravel: travel } = live;
      if (!bury || !b) {
        overshoot.current = 0;
        gesture.offer(null);
        return;
      }
      const press = byPointer ? pointer.current : keyboardPress.current;
      if (press) press.buryAction ??= buryActionOf(live);
      const min = travel ? b.valueNow - travel.min : b.valueMin;
      const max = travel ? b.valueNow + travel.max : b.valueMax;
      // The lock check is the gesture's, asked only of a candidate past the
      // threshold.
      const state = trackBury({
        bury,
        overshoot: overshoot.current ?? 0,
        delta,
        atMin: b.atMin,
        atMax: b.atMax,
        travelToEnd: Math.max(0, delta > 0 ? max - b.valueNow : b.valueNow - min),
        canDestroy: () => true,
      });
      overshoot.current = state.overshoot;
      const victim = state.armed ? ((state.candidateId as NodeId | undefined) ?? null) : null;
      if (!byPointer && gesture.state().armed !== victim) {
        keyboardArm.current =
          victim === null
            ? null
            : {
                id: victim,
                store,
                lifecycle: store.truth.getNode(victim)?.lifecycle,
              };
      }
      gesture.offer(victim);
    },
    [gesture, store],
  );

  const finish = useCallback(
    (commit: boolean, reason: string, undo = false) => {
      const drag = pointer.current;
      if (!drag) return;
      // The last write may not be on screen, or even published, when the press
      // ends. Asked before a bury commits, whose own writes should settle.
      const writes = unreported.current?.wrote;
      const unpainted =
        paint.pending() ||
        landing.current !== 'no' ||
        (drag.wrote &&
          [...(writes ?? []), ...(affordance.affects ?? []), affordance.childId, parentId].some(
            (id) => id !== undefined && store.getPending(id as NodeId) !== null,
          ));
      pointer.current = null;
      last.current = null;
      drag.session.end();
      let restored = false;
      const nested = landing.current !== 'no';
      if (!nested) landing.current = 'landing';
      try {
        restored = endGesture(commit, reason) && hides;
      } catch (error) {
        if (hides && changeStands(error)) discardReport();
        if (!nested) landing.current = 'no';
        reportResize();
        throw error;
      } finally {
        if (restored) discardReport();
        if (!nested) landing.current = 'no';
        onActiveChange(false, unpainted, writes);
      }
      const report = unreported.current;
      if (undo && report) {
        unreported.current = null;
        try {
          restored = undoDrag(
            store,
            parentId,
            report.log,
            writePlacement && ((id, patch, opts) => writePlacement(id, patch, affordance.id, opts)),
          );
        } catch (error) {
          unreported.current = report;
          reportResize();
          throw error;
        }
        if (!restored) unreported.current = report;
      }
      // A drag that ended any other way kept its sizes, so it is still reported.
      if (restored) discardReport();
      else reportResize();
    },
    [
      onActiveChange,
      endGesture,
      paint,
      affordance,
      parentId,
      store,
      hides,
      reportResize,
      discardReport,
      writePlacement,
    ],
  );
  useLayoutEffect(() => {
    const drag = pointer.current;
    if (drag && !samePress(drag, store, affordance, parentId, registry)) {
      finish(false, 'resize participants changed');
    }
  }, [store, parentId, registry, affordance, finish]);

  useLayoutEffect(() => {
    if (pointer.current) {
      if (!bury || (armedId !== null && armedId !== bury.atMin && armedId !== bury.atMax)) {
        overshoot.current = 0;
        gesture.offer(null);
      }
      return;
    }
    if (!revalidateKeyboardPress() || armedId === null) return;
    const atEndpoint = canCommitBury
      ? canCommitBury(affordance, armedId)
      : isBuryEndpoint(affordance.bounds, bury, armedId);
    if (!isCurrentKeyboardArm(armedId) || !atEndpoint) {
      gesture.cancel('resize endpoint changed');
    }
  }, [
    armedId,
    affordance,
    bury,
    canCommitBury,
    gesture,
    isCurrentKeyboardArm,
    revalidateKeyboardPress,
  ]);

  const movePointer = useCallback(
    (event: ClientPoint) => {
      const grab = pointer.current;
      if (!last.current || !grab) return;
      if (!samePress(grab, store, affordance, parentId, registry)) {
        finish(false, 'resize participants changed');
        return;
      }
      const at = screenPoint(event);
      const moved = screenDelta(last.current, at);
      if (moved.dx === 0 && moved.dy === 0) return;
      last.current = at;
      const frame = elementFrame(grab.target);
      const { dx, dy } = frame.toLayoutDelta(moved);
      // Container-relative pointer, for strategies whose extents are quantized
      // and cannot accumulate a few pixels at a time. Derived from this
      // handle's own box against the rect the strategy gave it, so no ancestor
      // needs measuring.
      const within = frame.within(at);
      const point = {
        x: affordance.rect.x - padX + within.x,
        y: affordance.rect.y - padY + within.y,
      };
      const bounds = affordance.bounds;
      const along = bounds?.orientation === 'vertical' ? dy : dx;
      let before: Affordance | undefined;
      try {
        const wrote = dispatch(
          {
            affordanceId: affordance.id,
            kind: 'drag',
            payload: {
              dx,
              dy,
              point,
              ...(grab.origin ? { press: grab.origin } : {}),
              grabOffset: grabOffset.current,
              ...(edgeGrabOffset.current ? { edgeGrabOffset: edgeGrabOffset.current } : {}),
              ...(handleGrabRatioY.current !== undefined
                ? { handleGrabRatioY: handleGrabRatioY.current }
                : {}),
              ...(grabRatio.current ? { grabRatio: grabRatio.current } : {}),
            },
          },
          along,
          (live) => {
            if (live && samePress(grab, store, live, parentId, registry)) {
              before = live;
              return true;
            }
            finish(false, 'resize participants changed');
            return false;
          },
        );
        // A strategy reports no pane sizes for a handle that only moves its pane.
        if (wrote || !bounds) {
          grab.wrote = true;
          paint.wrote();
        }
        if (pointer.current === grab && before) advanceBury(before, along, true);
      } catch (error) {
        finish(false, 'resize dispatch failed');
        throw error;
      }
    },
    [dispatch, store, parentId, registry, affordance, padX, padY, finish, advanceBury, paint],
  );
  const latestMove = useRef(movePointer);
  useLayoutEffect(() => {
    latestMove.current = movePointer;
  }, [movePointer]);
  const latestFinish = useRef(finish);
  useLayoutEffect(() => {
    latestFinish.current = finish;
  }, [finish]);
  const release = useCallback((event: ClientPoint) => {
    let completed = false;
    try {
      latestMove.current(event);
      completed = true;
    } finally {
      latestFinish.current(completed, 'pointerup');
    }
  }, []);
  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button > 0 || pointer.current !== null || !isLive()) return;
      const session = startPointerSession(e, {
        targetWindow: e.currentTarget.ownerDocument.defaultView,
        move: (move) => latestMove.current(move),
        release,
        cancel: (reason, event) => {
          if (reason === 'escape') event.preventDefault();
          latestFinish.current(false, reason, true);
        },
      });
      last.current = screenPoint(e);
      const within = elementFrame(e.currentTarget).within(last.current);
      const point = {
        x: affordance.rect.x - padX + within.x,
        y: affordance.rect.y - padY + within.y,
      };
      const bounds = affordance.bounds;
      const snap =
        bounds?.pointerStep === undefined
          ? undefined
          : {
              value: bounds.valueNow,
              pixels: bounds.pointerStep,
              bounds: {
                orientation: bounds.orientation,
                valueMin: bounds.valueMin,
                valueMax: bounds.valueMax,
              },
            };
      const press: AffordancePress = {
        session,
        wrote: false,
        target: e.currentTarget,
        ...(snap
          ? { origin: { point: { x: point.x - trackShift.x, y: point.y - trackShift.y }, snap } }
          : {}),
        ...resizeParticipants(store, affordance, parentId, registry),
      };
      pointer.current = press;
      const slice = affordance.seamSlice;
      const origin = slice ? slice.count / 2 - slice.index : 0.5;
      grabOffset.current = {
        x: point.x - trackRect.x - trackRect.w * (affordance.kind === 'resize-x' ? origin : 0.5),
        y: point.y - trackRect.y - trackRect.h * (affordance.kind === 'resize-y' ? origin : 0.5),
      };
      const edge = desktopResizeEdge(affordance.id);
      const anchor =
        edge === undefined ? undefined : desktopResizeAnchor(edge, affordance.rect, childRect);
      edgeGrabOffset.current = anchor
        ? { x: point.x - anchor.x, y: point.y - anchor.y }
        : undefined;
      handleGrabRatioY.current =
        affordance.kind.startsWith('drag') && trackRect.h > 0
          ? (point.y - trackRect.y) / trackRect.h
          : undefined;
      grabRatio.current =
        childRect && childRect.w > 0 && childRect.h > 0
          ? { x: (point.x - childRect.x) / childRect.w, y: (point.y - childRect.y) / childRect.h }
          : null;
      // Each call out can run host code that unmounts this handle or replaces
      // its panes, which has then already ended the press.
      reportResize();
      if (pointer.current !== press) return;
      raiseOnPress(store, affordance, parentId);
      if (pointer.current !== press) return;
      gesture.cancel('pressed again');
      if (pointer.current !== press) return;
      gesture.begin();
      capture();
      session.capture(e.currentTarget);
      onActiveChange(true);
    },
    [
      onActiveChange,
      store,
      parentId,
      registry,
      affordance,
      padX,
      padY,
      trackRect,
      trackShift,
      childRect,
      capture,
      gesture,
      release,
      reportResize,
      isLive,
    ],
  );
  // Unmounted mid-drag — the seam left the layout, or the host stopped
  // rendering it — the owner would otherwise stay marked as resizing.
  useLayoutEffect(
    () => () => {
      latestFinish.current(false, 'resize handle detached');
      // A key's step stands on its own, and no keyup will reach a handle that is gone.
      keyboardPress.current = null;
      reportResize();
      finishKeyMove();
      const reported = reportedKeys.current;
      reportedKeys.current = null;
      if (reported) releaseDragHandoffs(reported.store, reported.log);
    },
    [finishKeyMove, reportResize],
  );

  // The resize keys now down. A release reports the steps accumulated so far.
  const stepKeys = useRef(new Set<string>());
  const bounds = affordance.bounds;
  const travel = bounds ? undefined : affordance.travel;
  const travelRole = affordance.kind === 'resize-xy' ? 'resize handle' : 'move handle';
  // A move a key wrote, and what to say of it once it has been drawn. A clamped window takes the
  // key and writes nothing, and a later move by the app is not the key's to announce.
  const [moved, setMoved] = useState<KeyMove | null>(null);
  useLayoutEffect(() => {
    if (moved?.message !== undefined) finishKeyMove();
  }, [finishKeyMove, moved?.message]);
  const { x: atX, y: atY } = affordance.rect;
  const movedId = affordance.childId as NodeId | undefined;
  // Runs after the layout effects that write a controlled placement in the key's own commit, and
  // before the render that draws it. An owner yet to store anything answers with its first change,
  // and a write after that is the app's.
  useEffect(() => {
    const log = keyMoveLog.current;
    if (!moved || moved.message !== undefined || !log || movedId === undefined) return;
    settleKeyMove(store, log, movedId);
    watchDragAnswers(store, log, (id, answered) => {
      if (answered) settleKeyMove(store, log, id);
    });
  }, [moved, movedId, store]);
  if (
    moved &&
    moved.message === undefined &&
    movedId !== undefined &&
    (moved.x !== atX || moved.y !== atY) &&
    moved.stands(store)
  )
    setMoved({
      ...moved,
      message: `${accessibleName(store.published, movedId)} at ${Math.round(atX)}, ${Math.round(atY)}`,
    });
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.defaultPrevented || pointer.current || e.altKey || e.ctrlKey || e.metaKey) return;
      // A gesture already under way ends below, with its reason.
      if (!keyboardPress.current && !isLive()) return;
      if (!revalidateKeyboardPress() && e.key === 'Enter') {
        e.preventDefault();
        return;
      }
      const arrow = layoutArrow(e.key, () => elementFrame(e.currentTarget));
      if (travel) {
        const step = travel.step ?? keyStep;
        const dx = arrow?.axis === 'x' ? arrow.sign * step : 0;
        const dy = arrow?.axis === 'y' ? arrow.sign * step : 0;
        // An arrow on an axis this handle does not move on bubbles, as the
        // perpendicular arrows do on a seam.
        if ((dx === 0 || !travel.x) && (dy === 0 || !travel.y)) return;
        e.preventDefault();
        raiseOnPress(store, affordance, parentId);
        if (!isLive()) return;
        stepKeys.current.add(keyOf(e));
        finishKeyMove();
        const log = resizes || movedId === undefined ? undefined : createDragLog();
        if (
          stepKeyboard(
            { affordanceId: affordance.id, kind: 'drag', payload: { dx, dy } },
            0,
            log,
          ) &&
          log &&
          movedId !== undefined
        ) {
          keyMoveLog.current = log;
          setMoved({ x: atX, y: atY, stands: dragMoveStands(log, movedId, parentId) });
        }
        return;
      }
      if (!bounds) return;
      if (e.key === 'Enter') {
        // Unarmed, Enter is not ours: leave it to whatever the host binds.
        const victim = gesture.state().armed;
        if (victim === null) return;
        e.preventDefault();
        reportResize();
        const before = reportedKeys.current;
        const baseline = hides && before ? captureSeam(store, affordance) : undefined;
        const restoring = baseline ? createDragLog() : null;
        keyboardRestoreLog.current = restoring;
        try {
          if (
            endGesture(isCurrentKeyboardArm(victim), 'enter') &&
            before &&
            baseline &&
            restoring
          ) {
            const report = { ...before, baseline, strategyChanged: false };
            watchResizeAnswers(store, restoring, (id) => lateResize(report, id));
            emitResize(report);
          }
        } finally {
          keyboardRestoreLog.current = null;
          if (restoring) releaseDragHandoffs(store, restoring);
        }
        return;
      }
      if (e.key === 'Escape') {
        // Away from the clamp there is nothing to call off, so the key stays the
        // host's, but the next step still starts from the sizes it finds.
        if (gesture.state().armed !== null || (overshoot.current ?? 0) !== 0) e.preventDefault();
        endGesture(false, 'escape');
        reportResize();
        return;
      }
      const horizontal = bounds.orientation === 'horizontal';
      // A strategy whose units are not pixels says how far one press goes;
      // 8 of something is meaningless in cell counts.
      const step = bounds.step ?? keyStep;
      const endpoint = e.key === 'Home' ? 'min' : e.key === 'End' ? 'max' : undefined;
      let delta = 0;
      if (arrow?.axis === (horizontal ? 'x' : 'y')) delta = arrow.sign * step;
      else if (endpoint) {
        const end = endpoint === 'min' ? bounds.valueMin : bounds.valueMax;
        if (Number.isFinite(end)) delta = end - bounds.valueNow;
      } else return;
      e.preventDefault();
      raiseOnPress(store, affordance, parentId);
      if (!isLive()) return;
      stepKeys.current.add(keyOf(e));
      const event: EndpointResize = {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta },
        ...(endpoint ? { [RESIZE_ENDPOINT]: endpoint } : {}),
      };
      const before = stepKeyboard(event, delta);
      if (before && !endpoint && delta !== 0) advanceBury(before, delta);
    },
    [
      bounds,
      travel,
      finishKeyMove,
      resizes,
      affordance,
      store,
      atX,
      atY,
      movedId,
      parentId,
      keyStep,
      advanceBury,
      endGesture,
      stepKeyboard,
      revalidateKeyboardPress,
      gesture,
      isCurrentKeyboardArm,
      hides,
      reportResize,
      isLive,
    ],
  );
  const onKeyUp = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      const keys = stepKeys.current;
      // Apple browsers may omit keyup while Command is down. On Meta release we
      // cannot distinguish an arrow still held from one whose keyup was lost.
      if (
        e.key === 'Meta' &&
        /^(Mac|iPhone|iPad|iPod)/.test(
          e.currentTarget.ownerDocument.defaultView?.navigator.platform ?? '',
        )
      ) {
        keys.clear();
      } else if (!keys.delete(keyOf(e))) return;
      if (!pointer.current) reportResize();
    },
    [reportResize],
  );

  const onBlur = useCallback(() => {
    setMoved(null);
    stepKeys.current.clear();
    // A pointer gesture owns its accumulation; focus leaving mid-drag is not
    // the user abandoning it.
    if (pointer.current) return;
    reportResize();
    finishKeyMove();
    endGesture(false, 'blur');
  }, [endGesture, finishKeyMove, reportResize]);

  const travelX = travel?.x;
  const travelY = travel?.y;
  const refreshTravelKeys = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || Boolean(travelX) === Boolean(travelY)) return;
      const frame = elementFrame(element);
      const enabled = travelX ? 'x' : 'y';
      const horizontal = layoutArrow('ArrowRight', () => frame)?.axis === enabled;
      const vertical = layoutArrow('ArrowDown', () => frame)?.axis === enabled;
      const keys = travelKeys({ x: horizontal, y: vertical });
      if (keys) element.setAttribute('aria-keyshortcuts', keys);
      else element.removeAttribute('aria-keyshortcuts');
    },
    [travelX, travelY],
  );

  const rangeless =
    bounds !== undefined && bounds.valueMax <= bounds.valueMin && !bury?.pushAtFixedExtent;

  const unbounded = bounds?.valueMax === Infinity;

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: role is separator whenever the key handler is attached; the rule cannot see through the conditional. */}
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: same conditional — aria-orientation is set only alongside role="separator", which supports it. */}
      <div
        className="windease-affordance-hit"
        style={outerStyle}
        data-affordance-hit={affordance.id}
        {...buryArmed(armedId !== null)}
        onPointerDown={onPointerDown}
        draggable={false}
        onDragStart={preventNativeDrag}
        onKeyDown={bounds || travel ? onKeyDown : undefined}
        onKeyUp={bounds || travel ? onKeyUp : undefined}
        onBlur={onBlur}
        ref={refreshTravelKeys}
        onFocus={travel ? (event) => refreshTravelKeys(event.currentTarget) : undefined}
        role={bounds ? 'separator' : travel ? 'application' : undefined}
        tabIndex={bounds || travel ? (tabStop ? 0 : -1) : undefined}
        aria-roledescription={travel ? travelRole : undefined}
        aria-keyshortcuts={travel ? travelKeys(travel) : undefined}
        aria-orientation={
          bounds ? (bounds.orientation === 'horizontal' ? 'vertical' : 'horizontal') : undefined
        }
        aria-valuenow={bounds ? ariaValue(bounds.valueNow, bounds) : undefined}
        aria-valuemin={bounds ? ariaValue(bounds.valueMin, bounds) : undefined}
        aria-valuemax={
          bounds
            ? unbounded
              ? Math.max(STRIP_REACH_PROBE, Math.round(bounds.valueNow) + 1)
              : ariaValue(bounds.valueMax, bounds)
            : undefined
        }
        aria-valuetext={bounds && unbounded ? `${Math.round(bounds.valueNow)} pixels` : undefined}
        aria-label={bounds || travel ? label : undefined}
        aria-disabled={rangeless ? true : undefined}
      >
        <div
          style={innerStyle}
          data-affordance={affordance.id}
          data-affordance-kind={affordance.kind}
        />
      </div>
      {travel && affordance.kind !== 'resize-xy' ? (
        <div
          className="windease-live-region"
          aria-live="polite"
          aria-atomic="true"
          data-move-live=""
        >
          {moved?.message ?? ''}
        </div>
      ) : null}
      {bury ? (
        <div
          className="windease-live-region"
          aria-live="polite"
          aria-atomic="true"
          data-bury-live=""
        >
          {message}
        </div>
      ) : null}
    </>
  );
}
