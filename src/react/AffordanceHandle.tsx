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
import { cancelOnEscape, watchRelease } from '../gesture-dom.js';
import {
  type Affordance,
  type AxisScale,
  accessibleName,
  captureSeam,
  commitBury,
  destroyBlockedBy,
  elementScale,
  type LayoutEvent,
  type NodeId,
  type Rect,
  type SeamCapture,
  toLayoutDelta,
  toLocalPoint,
  trace,
  trackBury,
} from '../index.js';
import { coordinatedSeamWriter } from '../layout/seam-bury.js';
import type { Store } from '../store/index.js';
import { layoutOrigin } from '../view-dom.js';
import { buryArmed, hitArea, raiseOnPress } from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import type { ContainerLayout } from './useContainerLayout.js';
import { useGesture } from './useGesture.js';

export type WritePlacement = ContainerLayout['writePlacement'];

function travelKeys(travel: NonNullable<Affordance['travel']>): string {
  return [travel.x && 'ArrowLeft ArrowRight', travel.y && 'ArrowUp ArrowDown']
    .filter(Boolean)
    .join(' ');
}

interface ResizeParticipants {
  store: Store;
  kind: Affordance['kind'];
  affordanceId: string;
  parentId: NodeId | undefined;
  strategyId: string | undefined;
  affected: readonly AffectedPane[];
}

interface AffordancePress extends ResizeParticipants {
  id: number;
  target: HTMLDivElement;
}

function affectedPanes(store: Store, affordance: Affordance) {
  const ids =
    affordance.resizeParticipants ??
    affordance.affects ??
    (affordance.childId !== undefined ? [affordance.childId] : []);
  return ids.map((id) => {
    const node = store.getNodeTruth(id as NodeId);
    return {
      id,
      lifecycle: node?.lifecycle,
      state: node?.lifecycle.state,
      parentId: node?.membership?.parentId,
    };
  });
}
type AffectedPane = ReturnType<typeof affectedPanes>[number];

function strategyOf(store: Store, parentId: NodeId | undefined): string | undefined {
  return parentId === undefined ? undefined : store.getNodeTruth(parentId)?.container?.strategyId;
}

function resizeParticipants(
  store: Store,
  affordance: Affordance,
  parentId: NodeId | undefined,
): ResizeParticipants {
  return {
    store,
    kind: affordance.kind,
    affordanceId: affordance.id,
    parentId,
    strategyId: strategyOf(store, parentId),
    affected: affectedPanes(store, affordance),
  };
}

function samePress(
  held: ResizeParticipants,
  store: Store,
  affordance: Affordance,
  parentId: NodeId | undefined,
): boolean {
  if (
    held.store !== store ||
    held.affordanceId !== affordance.id ||
    held.kind !== affordance.kind ||
    held.parentId !== parentId ||
    held.strategyId !== strategyOf(store, parentId)
  )
    return false;
  const live = affectedPanes(store, affordance);
  return (
    live.length === held.affected.length &&
    live.every((pane, index) => {
      const old = held.affected[index]!;
      return (
        pane.id === old.id &&
        pane.lifecycle === old.lifecycle &&
        pane.state === old.state &&
        pane.parentId === old.parentId
      );
    })
  );
}

export interface AffordanceHandleProps {
  affordance: Affordance;
  dispatch: ContainerLayout['dispatchAffordance'];
  store: Store;
  parentId?: NodeId | undefined;
  trackRect: Rect;
  hitPad: number;
  keyStep: number;
  tabStop: boolean;
  label: string | undefined;
  onActiveChange: (active: boolean, finalResize?: boolean) => void;
  canBury?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  canCommitBury?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  onBuryArmChange: (victimId: NodeId | null) => void;
  writePlacement: WritePlacement | undefined;
  childRect?: Rect | undefined;
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
}

export function AffordanceHandle({
  affordance,
  dispatch: dispatchAffordance,
  store,
  parentId,
  trackRect,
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
}: AffordanceHandleProps) {
  const last = useRef<{ x: number; y: number } | null>(null);
  const grabOffset = useRef({ x: 0, y: 0 });
  // Screen pixels per layout pixel, read once per gesture: a view that zooms
  // mid-drag is not something a pointer delta can be reconciled against.
  const scale = useRef<AxisScale>({ x: 1, y: 1 });
  const grabRatio = useRef<{ x: number; y: number } | null>(null);
  const overshoot = useRef<number | null>(null);
  const workspaceTravel = useRef<{
    bounds: NonNullable<Affordance['bounds']>;
    position: number;
  } | null>(null);
  const pointer = useRef<AffordancePress | null>(null);
  const [dragging, setDragging] = useState(false);
  const stopReleaseWatch = useRef<(() => void) | null>(null);
  // What a hiding bury restores. Taken when the gesture begins, before it
  // writes anything.
  const captured = useRef<{ before: SeamCapture; written: Set<NodeId>; held: Set<NodeId> } | null>(
    null,
  );
  const bury = affordance.bury;
  const hides = bury?.action === 'hide';
  const tracksWorkspaceTravel = hides && parentId === undefined;
  const buryAction = useRef<'hide' | 'destroy' | null>(null);
  const keyboardArm = useRef<{
    store: Store;
    id: NodeId;
    lifecycle: AffectedPane['lifecycle'];
  } | null>(null);
  const keyboardPress = useRef<ResizeParticipants | null>(null);
  const isCurrentKeyboardArm = useCallback(
    (id: NodeId) => {
      const armed = keyboardArm.current;
      return (
        armed?.store === store &&
        armed.id === id &&
        armed.lifecycle === store.getNodeTruth(id)?.lifecycle
      );
    },
    [store],
  );
  const capture = useCallback(() => {
    if (hides && captured.current === null) {
      captured.current = {
        before: captureSeam(store, affordance),
        written: new Set(),
        held: new Set(),
      };
    }
  }, [hides, store, affordance]);
  const dispatch = useCallback(
    (
      event: LayoutEvent,
      delta = 0,
      permits?: (live: Affordance | undefined) => boolean,
      trackWrite = false,
    ) => {
      const written = captured.current?.written;
      const retreat = delta * (overshoot.current ?? 0) < 0;
      const applied = retreat || trackWrite ? new Set<NodeId>() : written;
      const strategyChanged =
        dispatchAffordance(event, applied, captured.current?.held, permits) === true;
      const resized = strategyChanged || Boolean(applied?.size);
      if (retreat && resized) {
        // Once a reverse move resizes a pane, the seam has left the clamp.
        // A stepped move that writes nothing still unwinds overshoot normally.
        overshoot.current = 0;
      }
      if (written && applied && applied !== written) for (const id of applied) written.add(id);
      return resized;
    },
    [dispatchAffordance],
  );

  const permitsBury = (id: NodeId) =>
    (parentId === undefined ||
      (store.getNodeTruth(id)?.membership?.parentId === parentId &&
        !store.isLocked(parentId, 'arrange'))) &&
    !affectsResizeLocked(store, affordance.affects) &&
    (hides ? !store.isLocked(id, 'hide') : destroyBlockedBy(store, id) === null) &&
    (canBury?.(affordance, id) ?? true);
  const [gesture, { armed: armedId, message }] = useGesture<NodeId>({
    name: `seam ${affordance.id}`,
    // Hiding destroys nothing, so a destroy lock does not refuse it.
    permits: permitsBury,
    commit: (victim) => {
      if (!bury || (bury.action ?? 'destroy') !== buryAction.current) return false;
      if (victim !== bury.atMin && victim !== bury.atMax) return false;
      if (!store.getNodeTruth(victim)) return false;
      if (!permitsBury(victim)) return false;
      if (canCommitBury) {
        if (!canCommitBury(affordance, victim)) return false;
      } else if (!canBury) {
        const { atMin, atMax } = affordance.bounds ?? {};
        if (
          atMin === atMax ||
          !((atMin && victim === bury.atMin) || (atMax && victim === bury.atMax))
        )
          return false;
      }
      const write: Parameters<typeof commitBury>[4] = writePlacement
        ? coordinatedSeamWriter((id, patch, opts) => writePlacement(id, patch, affordance.id, opts))
        : undefined;
      const capture = captured.current;
      return commitBury(
        store,
        affordance,
        victim,
        capture?.before,
        write,
        capture?.written,
        capture?.held,
      );
    },
    describe: (victim) =>
      `${accessibleName(store, victim)} will ${hides ? 'hide' : 'close'}. Press Enter to confirm, Escape to cancel.`,
    onArm: onBuryArmChange,
    onEnd: () => {
      overshoot.current = null;
      workspaceTravel.current = null;
      captured.current = null;
      buryAction.current = null;
      keyboardArm.current = null;
      keyboardPress.current = null;
    },
  });
  // A keyboard gesture begins on its first step; a pointer one on the press.
  const ensureBegun = useCallback(() => {
    if (!gesture.state().active) gesture.begin();
  }, [gesture]);

  const endGesture = useCallback(
    (commit: boolean, reason: string) => {
      if (commit) gesture.release();
      else gesture.cancel(reason);
    },
    [gesture],
  );

  const revalidateKeyboardPress = useCallback(() => {
    if (!keyboardPress.current || samePress(keyboardPress.current, store, affordance, parentId)) {
      return true;
    }
    endGesture(false, 'resize participants changed');
    return false;
  }, [store, affordance, parentId, endGesture]);
  const beginKeyboardPress = useCallback(() => {
    ensureBegun();
    keyboardPress.current ??= resizeParticipants(store, affordance, parentId);
    capture();
  }, [ensureBegun, store, affordance, parentId, capture]);

  const advanceBury = useCallback(
    (delta: number, pointer = false, wrote = false) => {
      const b = affordance.bounds;
      if (!bury || !b) return;
      const travel = pointer ? affordance.buryTravel : undefined;
      const trackWorkspace = pointer && tracksWorkspaceTravel;
      const pending = trackWorkspace ? workspaceTravel.current : null;
      const position = pending?.bounds === b ? pending.position : b.valueNow;
      if (trackWorkspace && wrote) {
        // A workspace drag clamps linearly against truth while this published
        // value may still be waiting for the Store's notification window.
        workspaceTravel.current = {
          bounds: b,
          position: Math.max(b.valueMin, Math.min(b.valueMax, position + delta)),
        };
      }
      // The lock check is the gesture's, asked only of a candidate past the
      // threshold.
      const state = trackBury({
        bury,
        overshoot: overshoot.current ?? 0,
        delta,
        atMin: position === b.valueNow ? b.atMin : position <= b.valueMin,
        atMax: position === b.valueNow ? b.atMax : position >= b.valueMax,
        travelToEnd: Math.max(
          0,
          delta > 0
            ? (travel?.max ?? b.valueMax - position)
            : (travel?.min ?? position - b.valueMin),
        ),
        canDestroy: () => true,
      });
      overshoot.current = state.overshoot;
      buryAction.current = state.armed ? (bury.action ?? 'destroy') : null;
      const victim = state.armed ? ((state.candidateId as NodeId | undefined) ?? null) : null;
      if (!pointer && gesture.state().armed !== victim) {
        keyboardArm.current =
          victim === null
            ? null
            : {
                id: victim,
                store,
                lifecycle: store.getNodeTruth(victim)?.lifecycle,
              };
      }
      gesture.offer(victim);
    },
    [bury, affordance.bounds, affordance.buryTravel, gesture, store, tracksWorkspaceTravel],
  );

  const finish = useCallback(
    (id: number, commit: boolean, reason: string, finalResize?: boolean) => {
      const drag = pointer.current;
      if (!drag || drag.id !== id) return;
      pointer.current = null;
      last.current = null;
      stopReleaseWatch.current?.();
      stopReleaseWatch.current = null;
      setDragging(false);
      try {
        drag.target.releasePointerCapture(id);
      } catch {
        // ignore
      }
      try {
        endGesture(commit, reason);
      } finally {
        onActiveChange(false, finalResize);
      }
    },
    [onActiveChange, endGesture],
  );
  useLayoutEffect(() => {
    const drag = pointer.current;
    if (drag && !samePress(drag, store, affordance, parentId)) {
      finish(drag.id, false, 'resize participants changed');
    }
  }, [store, parentId, affordance, finish]);

  useLayoutEffect(() => {
    if (pointer.current || !revalidateKeyboardPress() || armedId === null) return;
    const { atMin, atMax } = affordance.bounds ?? {};
    if (
      !isCurrentKeyboardArm(armedId) ||
      atMin === atMax ||
      !((atMin && armedId === bury?.atMin) || (atMax && armedId === bury?.atMax))
    ) {
      gesture.cancel('resize endpoint changed');
    }
  }, [armedId, affordance.bounds, bury, gesture, isCurrentKeyboardArm, revalidateKeyboardPress]);

  const movePointer = useCallback(
    (
      { pointerId, clientX, clientY }: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>,
      trackFinalResize = false,
    ) => {
      const grab = pointer.current;
      if (!last.current || !grab || grab.id !== pointerId) return;
      if (!samePress(grab, store, affordance, parentId)) {
        finish(pointerId, false, 'resize participants changed');
        return;
      }
      const sx = clientX - last.current.x;
      const sy = clientY - last.current.y;
      if (sx === 0 && sy === 0) return;
      last.current = { x: clientX, y: clientY };
      // The pointer moves in screen pixels and the strategy in layout pixels;
      // under a view they differ by the scale, nested views' included.
      const { dx, dy } = toLayoutDelta(sx, sy, scale.current);
      // Container-relative pointer, for strategies whose extents are quantized
      // and cannot accumulate a few pixels at a time. Derived from this
      // handle's own box against the rect the strategy gave it, so no ancestor
      // needs measuring.
      const box = grab.target.getBoundingClientRect();
      const within = toLocalPoint(
        { x: clientX, y: clientY },
        layoutOrigin(box, scale.current),
        scale.current,
      );
      const point = {
        x: affordance.rect.x - padXRef.current + within.x,
        y: affordance.rect.y - padYRef.current + within.y,
      };
      const bounds = affordance.bounds;
      const grabAlong =
        bounds?.orientation === 'vertical' ? grabOffset.current.y : grabOffset.current.x;
      const along = bounds?.orientation === 'vertical' ? dy : dx;
      try {
        const wrote = dispatch(
          {
            affordanceId: affordance.id,
            kind: 'drag',
            payload: {
              dx,
              dy,
              point,
              ...(bounds?.step !== undefined || (bounds && grabAlong !== 0)
                ? { grabOffset: grabOffset.current }
                : {}),
              ...(grabRatio.current ? { grabRatio: grabRatio.current } : {}),
            },
          },
          along,
          (live) => {
            if (live && samePress(grab, store, live, parentId)) return true;
            finish(pointerId, false, 'resize participants changed');
            return false;
          },
          tracksWorkspaceTravel || trackFinalResize,
        );
        if (pointer.current === grab) advanceBury(along, true, wrote);
        return wrote;
      } catch (error) {
        finish(pointerId, false, 'resize dispatch failed');
        throw error;
      }
    },
    [dispatch, store, parentId, affordance, finish, advanceBury, tracksWorkspaceTravel],
  );
  const latestMove = useRef(movePointer);
  useLayoutEffect(() => {
    latestMove.current = movePointer;
  }, [movePointer]);
  const release = useCallback(
    (event: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>) => {
      let completed = false;
      let finalResize: boolean | undefined;
      try {
        finalResize = latestMove.current(event, true);
        completed = true;
      } finally {
        finish(event.pointerId, completed, 'pointerup', finalResize);
      }
    },
    [finish],
  );
  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button > 0 || pointer.current !== null) return;
      pointer.current = {
        id: e.pointerId,
        target: e.currentTarget,
        ...resizeParticipants(store, affordance, parentId),
      };
      last.current = { x: e.clientX, y: e.clientY };
      scale.current = elementScale(e.currentTarget);
      const box = e.currentTarget.getBoundingClientRect();
      const within = toLocalPoint(
        { x: e.clientX, y: e.clientY },
        layoutOrigin(box, scale.current),
        scale.current,
      );
      const point = {
        x: affordance.rect.x - padXRef.current + within.x,
        y: affordance.rect.y - padYRef.current + within.y,
      };
      const slice = affordance.seamSlice;
      const origin = slice ? slice.count / 2 - slice.index : 0.5;
      grabOffset.current = {
        x: point.x - trackRect.x - trackRect.w * (affordance.kind === 'resize-x' ? origin : 0.5),
        y: point.y - trackRect.y - trackRect.h * (affordance.kind === 'resize-y' ? origin : 0.5),
      };
      grabRatio.current =
        childRect && childRect.w > 0 && childRect.h > 0
          ? { x: (point.x - childRect.x) / childRect.w, y: (point.y - childRect.y) / childRect.h }
          : null;
      raiseOnPress(store, affordance, parentId);
      gesture.cancel('pressed again');
      gesture.begin();
      capture();
      setDragging(true);
      const { pointerId, currentTarget } = e;
      let captured = false;
      try {
        currentTarget.setPointerCapture(pointerId);
        captured = currentTarget.hasPointerCapture(pointerId);
      } catch {
        // The element can be detached or the browser can lack pointer capture.
      }
      if (!captured) {
        const targetWindow = currentTarget.ownerDocument.defaultView;
        const move = (event: PointerEvent) => latestMove.current(event);
        targetWindow?.addEventListener('pointermove', move, true);
        const stopRelease = watchRelease(
          pointerId,
          {
            up: release,
            cancel: () => finish(pointerId, false, 'pointercancel outside handle'),
          },
          { capture: true, targetWindow },
        );
        stopReleaseWatch.current = () => {
          stopRelease();
          targetWindow?.removeEventListener('pointermove', move, true);
        };
      }
      onActiveChange(true);
    },
    [
      onActiveChange,
      store,
      parentId,
      affordance,
      trackRect,
      childRect,
      capture,
      gesture,
      finish,
      release,
    ],
  );
  // A cancelled gesture must not commit the bury: same shape, opposite verdict.
  const onPointerCancel = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => finish(e.pointerId, false, 'pointercancel'),
    [finish],
  );
  // Capture lost without a pointerup or pointercancel: no release follows, so
  // the drag ends here, uncommitted. A normal release clears the pointer first.
  const onLostPointerCapture = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (pointer.current?.id !== e.pointerId) return;
      trace('dnd', `seam ${affordance.id}: lost pointer capture mid-drag`);
      finish(e.pointerId, false, 'lost pointer capture');
    },
    [finish, affordance.id],
  );

  // Unmounted mid-drag — the seam left the layout, or the host stopped
  // rendering it — the owner would otherwise stay marked as resizing.
  const latestFinish = useRef(finish);
  latestFinish.current = finish;
  useLayoutEffect(
    () => () => {
      const drag = pointer.current;
      if (drag) latestFinish.current(drag.id, false, 'resize handle detached');
    },
    [],
  );

  useEffect(() => {
    const active = pointer.current;
    if (!dragging || !active) return;
    return cancelOnEscape(() => {
      const drag = pointer.current;
      if (drag) finish(drag.id, false, 'escape');
    }, active.target.ownerDocument.defaultView);
  }, [dragging, finish]);

  const bounds = affordance.bounds;
  const padXRef = useRef(0);
  const padYRef = useRef(0);
  const travel = bounds ? undefined : affordance.travel;
  const travelRole = affordance.kind === 'resize-xy' ? 'resize handle' : 'move handle';
  const [moved, setMoved] = useState(false);
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (pointer.current) return;
      if (!revalidateKeyboardPress() && e.key === 'Enter') {
        e.preventDefault();
        return;
      }
      if (travel) {
        const step = travel.step ?? keyStep;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        // An arrow on an axis this handle does not move on bubbles, as the
        // perpendicular arrows do on a seam.
        if ((dx === 0 || !travel.x) && (dy === 0 || !travel.y)) return;
        e.preventDefault();
        beginKeyboardPress();
        dispatch({ affordanceId: affordance.id, kind: 'drag', payload: { dx, dy } });
        setMoved(true);
        return;
      }
      if (!bounds) return;
      if (e.key === 'Enter') {
        // Unarmed, Enter is not ours: leave it to whatever the host binds.
        const victim = gesture.state().armed;
        if (victim === null) return;
        e.preventDefault();
        endGesture(isCurrentKeyboardArm(victim), 'enter');
        return;
      }
      if (e.key === 'Escape') {
        if (gesture.state().armed === null && (overshoot.current ?? 0) === 0) return;
        e.preventDefault();
        endGesture(false, 'escape');
        return;
      }
      const horizontal = bounds.orientation === 'horizontal';
      const back = horizontal ? 'ArrowLeft' : 'ArrowUp';
      const fwd = horizontal ? 'ArrowRight' : 'ArrowDown';
      // A strategy whose units are not pixels says how far one press goes;
      // 8 of something is meaningless in cell counts.
      const step = bounds.step ?? keyStep;
      let delta: number;
      if (e.key === back) delta = -step;
      else if (e.key === fwd) delta = step;
      else if (e.key === 'Home') delta = bounds.valueMin - bounds.valueNow;
      else if (e.key === 'End' && Number.isFinite(bounds.valueMax)) {
        delta = bounds.valueMax - bounds.valueNow;
      }
      // Anything else — including the perpendicular arrows — bubbles, so pane
      // navigation still works while a gutter holds focus.
      else return;
      e.preventDefault();
      if (delta === 0) return;
      beginKeyboardPress();
      // The same event the pointer sends: the strategy clamps once, where it
      // already clamps.
      dispatch(
        {
          affordanceId: affordance.id,
          kind: 'drag',
          payload: horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta },
        },
        delta,
      );
      advanceBury(delta);
    },
    [
      bounds,
      travel,
      dispatch,
      affordance.id,
      keyStep,
      advanceBury,
      endGesture,
      beginKeyboardPress,
      revalidateKeyboardPress,
      gesture,
      isCurrentKeyboardArm,
    ],
  );

  const onBlur = useCallback(() => {
    setMoved(false);
    // A pointer gesture owns its accumulation; focus leaving mid-drag is not
    // the user abandoning it.
    if (pointer.current) return;
    endGesture(false, 'blur');
  }, [endGesture]);

  const { padX, padY, outerStyle, innerStyle } = hitArea(
    affordance,
    hitPad,
    undefined,
    clipHitArea,
  );
  padXRef.current = padX;
  padYRef.current = padY;

  // A container squeezed under the sum of its panes' floors leaves every pane
  // at its floor, and the seam between them reports a range of one point.
  // Reported disabled rather than as a slider promising travel it cannot make.
  const rangeless = bounds !== undefined && bounds.valueMax <= bounds.valueMin;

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
        onPointerMove={movePointer}
        onPointerUp={release}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        draggable={false}
        onDragStart={preventNativeDrag}
        onKeyDown={bounds || travel ? onKeyDown : undefined}
        onBlur={onBlur}
        role={bounds ? 'separator' : travel ? 'button' : undefined}
        tabIndex={bounds || travel ? (tabStop ? 0 : -1) : undefined}
        aria-roledescription={travel ? travelRole : undefined}
        aria-keyshortcuts={travel ? travelKeys(travel) : undefined}
        aria-orientation={
          bounds ? (bounds.orientation === 'horizontal' ? 'vertical' : 'horizontal') : undefined
        }
        aria-valuenow={bounds ? Math.round(bounds.valueNow) : undefined}
        aria-valuemin={bounds ? Math.round(bounds.valueMin) : undefined}
        aria-valuemax={
          bounds && Number.isFinite(bounds.valueMax) ? Math.round(bounds.valueMax) : undefined
        }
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
          {moved && affordance.childId !== undefined
            ? `${accessibleName(store, affordance.childId as NodeId)} at ${Math.round(affordance.rect.x)}, ${Math.round(affordance.rect.y)}`
            : ''}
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
