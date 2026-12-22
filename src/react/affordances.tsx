import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type Affordance,
  accessibleName,
  clipUnderBand,
  commitReveal,
  frozenPaneRects,
  type NodeId,
  type Rect,
  type StickyInset,
  stuckRect,
  type VisibleRect,
} from '../index.js';
import { DESKTOP_DRAG_PREFIX, DESKTOP_RESIZE_PREFIX } from '../layout/desktop/config.js';
import { DESKTOP_DEPTH_PREFIX } from '../layout/desktop-controls.js';
import { unscopedAffordanceId } from '../layout/forward.js';
import { clipUnderBands } from '../layout/sticky.js';
import type { Store } from '../store/index.js';
import { AffordanceHandle, affectedPanes, type WritePlacement } from './AffordanceHandle.js';
import {
  AFFORDANCE_BASE,
  affordancePaintDepth,
  CLICK_RESET,
  raiseOnPress,
} from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import { RevealHandle } from './RevealHandle.js';
import type { ContainerLayout } from './useContainerLayout.js';

/** Args passed to function-form `affordances` callbacks. The function fully
 *  replaces the default renderer and is responsible for pointer events; call
 *  `dispatch` with `{ affordanceId, kind, payload }` to drive the strategy. */
export interface AffordanceRenderArgs {
  /** Whether this visual piece should participate in keyboard tab order. */
  tabStop: boolean;
  affordance: Affordance;
  dispatch: ContainerLayout['dispatchAffordance'];
  hitPad: number;
  /** Clips the padded hit box where a frozen pane covers the handle. */
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
  /** Reveal a hidden pane after checking the live layout. Only reveal handles expose this. */
  reveal?: (() => void) | undefined;
  /** Report the pane a release would close, or null once nothing is armed; the
   *  container marks it `data-bury-armed`, as the built-in handle does. Fits
   *  `useGesture`'s `onArm` as it is. */
  onArm: (victimId: NodeId | null) => void;
  /** Report whether a resize drag is held so the host can suspend settle animations.
   * Pass `finalResize` when releasing after the final pointer sample resized a pane. */
  onActive: (active: boolean, finalResize?: boolean) => void;
}

/**
 * Replaces the built-in affordance layer wholesale. Taking this over means
 * owning pointer handling and keyboard operability for every seam it draws.
 */
export type AffordanceRenderer = (args: AffordanceRenderArgs) => ReactNode;

/**
 * What a screen reader announces for a gutter. Composed from the panes the
 * affordance moves, using the same naming the focus system uses, so a consumer
 * who set `meta.title` gets a usable name without a second API.
 */
function affordanceLabel(store: Store, aff: Affordance): string | undefined {
  if (aff.name) return aff.name;
  const ids = aff.affects ?? (aff.childId !== undefined ? [aff.childId] : []);
  if (ids.length === 0) return aff.label;
  const names = ids.map((id) => accessibleName(store.published, id as NodeId));
  return `${aff.label ?? 'resize'} ${names.join(' and ')}`;
}

const noBuryArmChange = () => {};
const bindingIds = new WeakMap<object, number>();
let nextBindingId = 0;
function bindingId(binding: object | undefined): number | undefined {
  if (!binding) return undefined;
  const id = bindingIds.get(binding) ?? ++nextBindingId;
  bindingIds.set(binding, id);
  return id;
}

export interface AffordanceLayerProps {
  /** `true` for the built-in handle, or a renderer that fully replaces it. */
  render: boolean | AffordanceRenderer;
  affordances: readonly Affordance[];
  dispatch: ContainerLayout['dispatchAffordance'];
  store: Store;
  parentId?: NodeId | undefined;
  hitPad: number;
  keyStep: number;
  tabStop: boolean;
  onActiveChange: (id: string | null, finalResize?: boolean, affected?: readonly NodeId[]) => void;
  /** The node a release would destroy right now, or null. Optional: a host
   *  with no per-pane element to mark still gets the destroy. */
  onBuryArmChange?: (victimId: NodeId | null) => void;
  permitsBury?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  permitsBuryCommit?: ((affordance: Affordance, victim: NodeId) => boolean) | undefined;
  permitsReveal?: (affordance: Affordance) => boolean;
  gestureIdentity?: (affordance: Affordance) => string;
  clipHitArea?: (affordance: Affordance, hit: Rect) => Rect;
  /** The part of the layout in view, which a sticky seam is held against. */
  visible?: VisibleRect | undefined;
  /** The container's placements and sticky insets, which a seam scrolled
   *  under a frozen pane is clipped against. */
  placements?: ReadonlyMap<NodeId, Rect>;
  sticky?: ReadonlyMap<NodeId, StickyInset> | undefined;
  /** How a seam bury puts sizes back: through placement control where a child
   *  has it. Absent, straight to the store. */
  writePlacement?: WritePlacement;
}

function hitPriority(affordance: Affordance): number {
  if (affordance.kind === 'click') return 2;
  return Number(affordance.kind.startsWith('resize-'));
}

/** The axis a seam drags along, which is the one a frozen pane hides it on. */
function seamAxis(aff: Affordance): 'x' | 'y' | undefined {
  const o = aff.bounds?.orientation;
  if (aff.reveal) return aff.kind === 'resize-y' ? 'y' : 'x';
  return o === 'horizontal' ? 'x' : o === 'vertical' ? 'y' : undefined;
}

/** Keep resize padding out of the central part of a desktop title band. */
function clipDesktopResizeHit(hit: Rect, resize: Rect, band: Rect, axis: 'x' | 'y'): Rect {
  const span = axis === 'x' ? 'w' : 'h';
  const inset = band[span] / (axis === 'x' ? 4 : 3);
  const start = resize[axis] + resize[span] / 2 < band[axis] + band[span] / 2;
  if (start) {
    const end = Math.min(hit[axis] + hit[span], band[axis] + inset);
    return { ...hit, [span]: Math.max(0, end - hit[axis]) };
  }
  const edge = Math.max(hit[axis], band[axis] + band[span] - inset);
  return { ...hit, [axis]: edge, [span]: Math.max(0, hit[axis] + hit[span] - edge) };
}

function clipFrozenHit(hit: Rect, visible: Rect, axis: 'x' | 'y', band: Rect): Rect {
  const cross = axis === 'x' ? 'y' : 'x';
  const span = axis === 'x' ? 'w' : 'h';
  const length = axis === 'x' ? 'h' : 'w';
  const limit = band[axis] + band[span];
  if (
    hit[axis] >= limit ||
    hit[axis] + hit[span] <= band[axis] ||
    hit[cross] >= band[cross] + band[length] ||
    hit[cross] + hit[length] <= band[cross]
  )
    return hit;
  if (visible[axis] >= limit)
    return { ...hit, [axis]: limit, [span]: hit[axis] + hit[span] - limit };
  if (visible[axis] + visible[span] <= band[axis])
    return { ...hit, [span]: band[axis] - hit[axis] };
  return clipUnderBand(hit, axis, { [axis]: band }, undefined);
}

/**
 * Trim the part of a hit box a page button covers, when what is left is one box.
 * The button paints above the handle, so a box left whole still yields to it.
 */
function clipPageBarHit(hit: Rect, bar: Rect): Rect {
  for (const axis of ['x', 'y'] as const) {
    const cross = axis === 'x' ? 'y' : 'x';
    const span = axis === 'x' ? 'w' : 'h';
    const length = axis === 'x' ? 'h' : 'w';
    if (bar[cross] > hit[cross] || bar[cross] + bar[length] < hit[cross] + hit[length]) continue;
    const start = hit[axis];
    const end = start + hit[span];
    const barEnd = bar[axis] + bar[span];
    if (barEnd <= start || bar[axis] >= end) return hit;
    if (bar[axis] <= start) {
      const at = Math.min(end, barEnd);
      return { ...hit, [axis]: at, [span]: end - at };
    }
    if (barEnd >= end) return { ...hit, [span]: bar[axis] - start };
  }
  return hit;
}

function CustomAffordance({
  render,
  dispatch,
  reveal,
  onArm,
  onActive,
  ...args
}: AffordanceRenderArgs & { render: AffordanceRenderer }) {
  const [binding, setBinding] = useState(() => ({ live: false, retired: false }));
  const latest = useRef({ dispatch, reveal, onArm, onActive });
  const active = useRef(false);
  const armed = useRef<NodeId | null>(null);
  useInsertionEffect(() => {
    latest.current = { dispatch, reveal, onArm, onActive };
  }, [dispatch, reveal, onArm, onActive]);
  useLayoutEffect(() => {
    // Suspense reconnects layout effects. A callback held before the hide
    // must not become live again when a new press becomes possible.
    if (binding.retired) {
      setBinding({ live: false, retired: false });
      return;
    }
    binding.live = true;
    return () => {
      binding.live = false;
      binding.retired = true;
      if (active.current) {
        active.current = false;
        latest.current.onActive(false);
      }
      if (armed.current !== null) {
        armed.current = null;
        latest.current.onArm(null);
      }
    };
  }, [binding]);
  return render({
    ...args,
    dispatch: (...event) => {
      if (binding.live) return latest.current.dispatch(...event);
    },
    ...(reveal
      ? {
          reveal: () => {
            if (binding.live) latest.current.reveal?.();
          },
        }
      : {}),
    onArm: (id) => {
      if (!binding.live) return;
      armed.current = id;
      latest.current.onArm(id);
    },
    onActive: (on, finalResize) => {
      if (!binding.live) return;
      active.current = on;
      latest.current.onActive(on, finalResize);
    },
  });
}

/**
 * The strategy's affordances as DOM. Shared by `<Container>` and the
 * `<Zone>` / `<Panel>` presets so a seam is the same element, with the same
 * keyboard contract, whichever path built the tree.
 */
export function AffordanceLayer({
  render,
  affordances,
  dispatch,
  store,
  parentId,
  hitPad,
  keyStep,
  tabStop,
  onActiveChange,
  onBuryArmChange: publishBuryArm = noBuryArmChange,
  permitsBury,
  permitsBuryCommit,
  permitsReveal,
  gestureIdentity,
  clipHitArea: clipHostHitArea,
  visible,
  placements,
  sticky,
  writePlacement,
}: AffordanceLayerProps) {
  // Each handle keeps its committed slot within the same hit priority.
  // Following the strategy's order instead would move a
  // pressed handle when the press raises its window, dropping the pointer
  // capture the drag runs on.
  const firstSeen = useRef(new Map<string, number>());
  const activeIds = useRef(new Map<string, string>());
  const armedVictims = useRef(new Map<string, NodeId>());
  const labels = () =>
    render ? JSON.stringify(affordances.map((aff) => affordanceLabel(store, aff))) : '';
  useSyncExternalStore((cb) => store.subscribe(cb), labels, labels);
  const seen = firstSeen.current;
  const ordered = [...affordances].sort(
    (a, b) =>
      hitPriority(a) - hitPriority(b) ||
      (seen.get(a.id) ?? seen.size) - (seen.get(b.id) ?? seen.size),
  );
  useLayoutEffect(() => {
    firstSeen.current = new Map(ordered.map((aff, index) => [aff.id, index]));
  }, [ordered]);
  const reportActive = (
    key: string,
    affordance: Affordance,
    active: boolean,
    finalResize?: boolean,
  ) => {
    const handles = activeIds.current;
    if (active) {
      handles.delete(key);
      handles.set(key, affordance.id);
    } else if (!handles.delete(key)) return;
    const last = [...handles.values()].at(-1) ?? null;
    if (!finalResize) {
      onActiveChange(last, finalResize);
      return;
    }
    const affected = new Set((affordance.affects ?? []) as readonly NodeId[]);
    if (affordance.childId !== undefined) affected.add(affordance.childId as NodeId);
    if (parentId !== undefined) affected.add(parentId);
    onActiveChange(last, finalResize, [...affected]);
  };
  const reportArm = (handle: string, victim: NodeId | null) => {
    if (victim === null && !armedVictims.current.has(handle)) return;
    armedVictims.current.delete(handle);
    if (victim !== null) armedVictims.current.set(handle, victim);
    publishBuryArm([...armedVictims.current.values()].at(-1) ?? null);
  };
  const renderMode = typeof render === 'function' ? 'custom' : render ? 'default' : 'off';
  const keyFor = useCallback(
    (aff: Affordance) => {
      const key = gestureIdentity?.(aff) ?? aff.id;
      if (renderMode !== 'custom') return key;
      const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
      return JSON.stringify([
        bindingId(store),
        parentId,
        bindingId(parent?.lifecycle),
        parent?.container?.strategyId,
        key,
        aff.kind,
        affectedPanes(store, aff).map(({ id, lifecycle, state, parentId }) => [
          id,
          bindingId(lifecycle),
          state,
          parentId,
        ]),
      ]);
    },
    [store, parentId, renderMode, gestureIdentity],
  );
  const handoffs = useRef(new Set<() => void>());
  const holdHandoff = useCallback((cancel: () => void) => {
    handoffs.current.add(cancel);
    return () => {
      handoffs.current.delete(cancel);
    };
  }, []);
  // Suspense runs layout cleanups while it hides a tree, and a handoff outlives that.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a handoff belongs to the store it began in.
  useInsertionEffect(() => {
    const held = handoffs.current;
    return () => {
      for (const cancel of held) cancel();
    };
  }, [store]);
  const reports = useRef({ onActiveChange, publishBuryArm });
  useLayoutEffect(() => {
    reports.current = { onActiveChange, publishBuryArm };
  }, [onActiveChange, publishBuryArm]);
  useLayoutEffect(
    () => () => {
      if (activeIds.current.size > 0) {
        activeIds.current.clear();
        reports.current.onActiveChange(null);
      }
      if (armedVictims.current.size > 0) {
        armedVictims.current.clear();
        reports.current.publishBuryArm(null);
      }
    },
    [],
  );
  const previousMode = useRef(renderMode);
  useLayoutEffect(() => {
    const victims = armedVictims.current;
    const changedMode = renderMode !== previousMode.current;
    previousMode.current = renderMode;
    const active = activeIds.current;
    const mounted = renderMode === 'off' ? [] : affordances;
    const keys = new Set(mounted.map(keyFor));
    let released = false;
    for (const key of active.keys()) {
      if (changedMode || !keys.has(key)) released = active.delete(key) || released;
    }
    if (released) onActiveChange([...active.values()].at(-1) ?? null);
    let changed = false;
    for (const key of victims.keys()) {
      if (changedMode || !keys.has(key)) {
        victims.delete(key);
        changed = true;
      }
    }
    if (changed) publishBuryArm([...victims.values()].at(-1) ?? null);
  }, [affordances, keyFor, onActiveChange, publishBuryArm, renderMode]);
  if (!render) return null;
  const shownAt = <T extends Rect>(rect: T, inset: StickyInset | undefined): T =>
    visible ? stuckRect(rect, inset, visible) : rect;
  const titleBands = new Map<string, Rect>();
  for (const aff of ordered) {
    const id = unscopedAffordanceId(aff.id);
    if (id.startsWith(DESKTOP_DRAG_PREFIX)) {
      // Use the scoped prefix as well as the child so separate nested layers stay independent.
      const layer = aff.id.slice(0, aff.id.length - id.length);
      titleBands.set(layer + id.slice(DESKTOP_DRAG_PREFIX.length), shownAt(aff.rect, aff.sticky));
    }
  }
  const pageBars = affordances
    .filter((aff) => aff.kind === 'click' && unscopedAffordanceId(aff.id).startsWith('page:'))
    .map((aff) => ({ rect: aff.rect, depth: affordancePaintDepth(aff) }));
  const frozen =
    placements && sticky && visible
      ? frozenPaneRects(placements, sticky, visible)
      : { x: [], y: [] };
  const seams: { x: Rect[]; y: Rect[] } = { x: [], y: [] };
  for (const aff of ordered) {
    const axis = seamAxis(aff);
    if (!axis || aff.reveal || !aff.kind.startsWith('resize-')) continue;
    const rect = shownAt(aff.rect, aff.sticky);
    const shown = clipUnderBands(rect, axis, frozen[axis], aff.sticky, visible);
    if (shown.w > 0 && shown.h > 0) seams[axis].push(shown);
  }
  const keyboardGroups = new Set<string>();
  return (
    <>
      {ordered.map((placed, index) => {
        const across = seamAxis(placed);
        const rect = shownAt(placed.rect, placed.sticky);
        const shown = across
          ? clipUnderBands(rect, across, frozen[across], placed.sticky, visible)
          : rect;
        const aff = shown === placed.rect ? placed : { ...placed, rect: shown };
        const reveal = aff.reveal;
        const canCommit = () =>
          (renderMode !== 'custom' || keyFor(aff) === key) &&
          reveal !== undefined &&
          (parentId === undefined ||
            store.truth.getNode(reveal.id as NodeId)?.membership?.parentId === parentId) &&
          (permitsReveal?.(aff) ?? true);
        const key = keyFor(aff);
        // A frozen handle shifts on screen; its strategy still sees the unscrolled track.
        const offsetX = rect.x - placed.rect.x;
        const offsetY = rect.y - placed.rect.y;
        const dispatchAtTrack: ContainerLayout['dispatchAffordance'] = (event, ...rest) => {
          if (renderMode === 'custom' && keyFor(aff) !== key) return;
          if (
            event.kind === 'click' &&
            aff.kind === 'click' &&
            aff.childId !== undefined &&
            event.affordanceId === aff.id &&
            !unscopedAffordanceId(aff.id).startsWith(DESKTOP_DEPTH_PREFIX)
          ) {
            const [written, held, permits, onDispatched] = rest;
            const id = aff.childId as NodeId;
            const lifecycle = store.truth.getNode(id)?.lifecycle;
            return dispatch(event, written, held, permits, (live) => {
              if (
                live.kind === 'click' &&
                live.childId === id &&
                lifecycle &&
                store.truth.getNode(id)?.lifecycle === lifecycle
              ) {
                raiseOnPress(store, live, parentId);
              }
              onDispatched?.(live);
            });
          }
          if (event.kind !== 'drag' || !event.payload.point || (offsetX === 0 && offsetY === 0)) {
            return dispatch(event, ...rest);
          }
          const point = event.payload.point;
          return dispatch(
            {
              ...event,
              payload: {
                ...event.payload,
                rawPoint: event.payload.rawPoint ?? point,
                point: { x: point.x - offsetX, y: point.y - offsetY },
              },
            },
            ...rest,
          );
        };
        let clipHitArea: AffordanceRenderArgs['clipHitArea'];
        if (aff.reveal && (shown.w <= 0 || shown.h <= 0)) {
          // Preserve the button's keyboard action after all pointer geometry is covered.
          clipHitArea = (hit) => ({ ...hit, w: 0, h: 0 });
        } else if (across) {
          const covers = placed.sticky?.[across] === undefined ? [...frozen[across]] : [];
          if (aff.reveal) {
            covers.push(...seams[across]);
            for (let i = 0; i < index; i++) {
              const other = ordered[i]!;
              if (other.reveal && seamAxis(other) === across) {
                covers.push(shownAt(other.rect, other.sticky));
              }
            }
          }
          if (covers.length > 0) {
            clipHitArea = (hit) =>
              covers.reduce((r, band) => clipFrozenHit(r, shown, across, band), hit);
          }
        }
        const id = unscopedAffordanceId(aff.id);
        const group =
          aff.keyboardGroup === undefined
            ? undefined
            : aff.id.slice(0, aff.id.length - id.length) + aff.keyboardGroup;
        const canTab = tabStop && (group === undefined || !keyboardGroups.has(group));
        if (group !== undefined) keyboardGroups.add(group);
        if (id.startsWith(DESKTOP_RESIZE_PREFIX)) {
          const rest = id.slice(DESKTOP_RESIZE_PREFIX.length);
          const colon = rest.indexOf(':');
          const layer = aff.id.slice(0, aff.id.length - id.length);
          const band = titleBands.get(layer + rest.slice(colon + 1));
          if (band && band.h > 0) {
            const axis = /[we]/.test(rest.slice(0, colon)) ? 'x' : 'y';
            const previousClip = clipHitArea;
            clipHitArea = (hit) =>
              clipDesktopResizeHit(previousClip?.(hit) ?? hit, shown, band, axis);
          }
        }
        if (aff.kind.startsWith('resize-') && pageBars.length > 0) {
          const clipFrozen = clipHitArea;
          const depth = affordancePaintDepth(aff);
          clipHitArea = (hit) =>
            pageBars.reduce(
              (area, bar) => (bar.depth >= depth ? clipPageBarHit(area, bar.rect) : area),
              clipFrozen?.(hit) ?? hit,
            );
        }
        if (clipHostHitArea) {
          const previousClip = clipHitArea;
          clipHitArea = (hit) => clipHostHitArea(aff, previousClip?.(hit) ?? hit);
        }
        const onBuryArmChange = (victim: NodeId | null) => reportArm(key, victim);
        const childId = aff.childId;
        const child = childId === undefined ? undefined : placements?.get(childId as NodeId);
        const childInset = childId === undefined ? undefined : sticky?.get(childId as NodeId);
        return typeof render === 'function' ? (
          <CustomAffordance
            key={key}
            render={render}
            affordance={aff}
            dispatch={dispatchAtTrack}
            tabStop={canTab}
            hitPad={hitPad}
            clipHitArea={clipHitArea}
            reveal={
              reveal
                ? () => {
                    if (canCommit()) commitReveal(store, aff);
                  }
                : undefined
            }
            onArm={onBuryArmChange}
            onActive={(active, finalResize) => reportActive(key, aff, active, finalResize)}
          />
        ) : aff.kind === 'click' ? (
          <ClickAffordance
            key={key}
            affordance={aff}
            dispatch={dispatchAtTrack}
            store={store}
            parentId={parentId}
            tabStop={canTab}
            label={affordanceLabel(store, aff)}
          />
        ) : reveal ? (
          <RevealHandle
            key={key}
            affordance={aff}
            store={store}
            hitPad={hitPad}
            clipHitArea={clipHitArea}
            canCommit={canCommit}
            tabStop={canTab}
            label={affordanceLabel(store, aff)}
            onActiveChange={(active) => reportActive(key, aff, active)}
            holdHandoff={holdHandoff}
          />
        ) : (
          <AffordanceHandle
            key={key}
            affordance={aff}
            dispatch={dispatchAtTrack}
            store={store}
            parentId={parentId}
            trackRect={rect}
            trackShift={{ x: offsetX, y: offsetY }}
            hitPad={hitPad}
            keyStep={keyStep}
            tabStop={canTab}
            label={affordanceLabel(store, aff)}
            onActiveChange={(active, finalResize) => reportActive(key, aff, active, finalResize)}
            onBuryArmChange={onBuryArmChange}
            canBury={permitsBury}
            canCommitBury={permitsBuryCommit}
            clipHitArea={clipHitArea}
            writePlacement={writePlacement}
            childRect={child && shownAt(child, childInset)}
          />
        );
      })}
    </>
  );
}

interface ClickAffordanceProps {
  affordance: Affordance;
  dispatch: ContainerLayout['dispatchAffordance'];
  store: Store;
  parentId: NodeId | undefined;
  tabStop: boolean;
  label: string | undefined;
}

/** A `click` affordance: an empty native button, which sends one `'click'` event
 *  per press from the pointer, Enter or Space. The chrome beneath draws it. */
function ClickAffordance({
  affordance,
  dispatch,
  store,
  parentId,
  tabStop,
  label,
}: ClickAffordanceProps) {
  const owner = () =>
    affordance.childId === undefined
      ? undefined
      : store.truth.getNode(affordance.childId as NodeId)?.lifecycle;
  const pressBinding = () => {
    const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
    return JSON.stringify([
      bindingId(store),
      parentId,
      bindingId(parent?.lifecycle),
      parent?.container?.strategyId,
      affordance.childId,
      bindingId(owner()),
    ]);
  };
  const pressed = useRef<string | null>(null);
  const keyed = useRef<string | null>(null);
  const press = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const pointer = event.detail > 0;
    const held = pointer ? pressed.current : keyed.current;
    pressed.current = null;
    // Assistive technology clicks with neither a pointer press nor a key held.
    if ((pointer || held !== null) && held !== pressBinding()) return;
    dispatch({ affordanceId: affordance.id, kind: 'click', payload: {} });
  };
  const { rect } = affordance;
  const style: CSSProperties = {
    ...AFFORDANCE_BASE,
    ...CLICK_RESET,
    left: rect.x,
    top: rect.y,
    width: rect.w,
    height: rect.h,
    zIndex: affordancePaintDepth(affordance),
  };
  if (affordance.cursor) style.cursor = affordance.cursor;
  return (
    <button
      type="button"
      className="windease-affordance-hit"
      style={style}
      tabIndex={tabStop ? 0 : -1}
      aria-label={label}
      aria-current={affordance.current}
      data-affordance-hit={affordance.id}
      data-affordance={affordance.id}
      data-affordance-kind={affordance.kind}
      onPointerDown={(event) => {
        if (event.button === 0) pressed.current = pressBinding();
      }}
      onPointerCancel={() => {
        pressed.current = null;
      }}
      onKeyDown={(event) => {
        if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) {
          keyed.current = pressBinding();
        }
      }}
      onKeyUp={(event) => {
        // A browser clicks for Space just after this event, still under the held press.
        if (event.key === 'Enter') keyed.current = null;
        else if (event.key === ' ') {
          setTimeout(() => {
            keyed.current = null;
          });
        }
      }}
      onBlur={() => {
        keyed.current = null;
      }}
      onClick={press}
      draggable={false}
      onDragStart={preventNativeDrag}
    />
  );
}
