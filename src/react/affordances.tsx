import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { noteDragWrite } from '../drag-log.js';
import {
  type Affordance,
  accessibleName,
  clipUnderBand,
  commitReveal,
  type NodeId,
  type Rect,
  type StickyInset,
  stuckRect,
  trace,
  type VisibleRect,
} from '../index.js';
import { DESKTOP_DRAG_PREFIX, DESKTOP_RESIZE_PREFIX } from '../layout/desktop/config.js';
import { DESKTOP_DEPTH_PREFIX } from '../layout/desktop-controls.js';
import { unscopedAffordanceId } from '../layout/forward.js';
import { clipUnderBands } from '../layout/sticky.js';
import type { Store } from '../store/index.js';
import { AffordanceHandle, type WritePlacement } from './AffordanceHandle.js';
import {
  AFFORDANCE_BASE,
  affordancePaintDepth,
  CLICK_RESET,
  raiseOnPress,
} from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import {
  bindPress,
  buryActionOf,
  clickAction,
  containerBinding,
  isBound,
  matchesParticipants,
  type PressBinding,
  retainBinding,
  sameBinding,
  signaturesMatch,
} from './press-binding.js';
import { RevealHandle } from './RevealHandle.js';
import { useOptionalStrategyRegistry } from './strategies.js';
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
const NO_BINDINGS: ReadonlyMap<Affordance, PressBinding> = new Map();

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
  /** The CSS layer each pane paints in, where that is not its placement's rounded depth. */
  paneDepths?: ReadonlyMap<NodeId, number> | undefined;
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
  const crossLimit = band[cross] + band[length];
  if (visible[cross] >= crossLimit)
    return { ...hit, [cross]: crossLimit, [length]: hit[cross] + hit[length] - crossLimit };
  if (visible[cross] + visible[length] <= band[cross])
    return { ...hit, [length]: band[cross] - hit[cross] };
  return clipUnderBand(hit, axis, { [axis]: band }, undefined, visible);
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

/** Something drawn over the container that can hide part of a handle. */
interface Cover {
  /** What of it is on screen. */
  rect: Rect;
  /** The CSS layer it paints in. */
  depth: number;
}

function CustomAffordance({
  render,
  dispatch,
  reveal,
  onArm,
  onActive,
  store,
  ...args
}: Omit<AffordanceRenderArgs, 'onActive'> & {
  render: AffordanceRenderer;
  store: Store;
  onActive: (active: boolean, finalResize?: boolean, writes?: ReadonlySet<NodeId>) => void;
}) {
  const [binding, setBinding] = useState(() => ({ live: false, retired: false }));
  const latest = useRef({ dispatch, reveal, onArm, onActive });
  const active = useRef<Set<NodeId> | null>(null);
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
        active.current = null;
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
      if (!binding.live) return;
      const writes = active.current;
      if (!writes || event[0].kind !== 'drag') return latest.current.dispatch(...event);
      const callerWrites = event[1];
      event[1] ??= writes;
      const result = latest.current.dispatch(...event);
      if (callerWrites) for (const id of callerWrites) noteDragWrite(store, writes, id);
      return result;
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
      const writes = active.current;
      active.current = on ? (writes ?? new Set()) : null;
      latest.current.onActive(on, finalResize, writes ?? undefined);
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
  paneDepths,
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
  const subscribe = useCallback((notify: () => void) => store.subscribe(notify), [store]);
  useSyncExternalStore(subscribe, labels, labels);
  const registry = useOptionalStrategyRegistry();
  const off = !render;
  // From the published store, as everything else on screen is. The same map until a
  // publication changes one of them, which renders the controls again.
  const readBindings = useMemo(() => {
    if (off) return () => NO_BINDINGS;
    let read = NO_BINDINGS;
    return () => {
      const view = store.published;
      const container = containerBinding(store, view, parentId, registry);
      const current = affordances.every((aff) => {
        const binding = read.get(aff);
        return binding !== undefined && isBound(binding, container, view);
      });
      if (!current)
        read = new Map(affordances.map((aff) => [aff, bindPress(container, view, aff)]));
      return read;
    };
  }, [off, affordances, store, parentId, registry]);
  const bindings = useSyncExternalStore(subscribe, readBindings, readBindings);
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
    writes?: ReadonlySet<NodeId>,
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
    const affected = new Set(writes);
    for (const id of affordance.affects ?? []) affected.add(id as NodeId);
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
  const retained = useRef(new Map<string, { binding: PressBinding; epoch: number }>());
  const nextBindings = new Map<string, { binding: PressBinding; epoch: number }>();
  const controls = new Map<Affordance, { binding: PressBinding; key: string; epoch: number }>();
  for (const aff of render ? affordances : []) {
    const candidate = bindings.get(aff)!;
    const gesture = gestureIdentity?.(aff) ?? aff.id;
    const retain = renderMode === 'custom' || aff.kind === 'click';
    const previous = retain ? retained.current.get(gesture) : undefined;
    const compatible = previous && sameBinding(previous.binding, candidate);
    const binding = compatible ? retainBinding(previous.binding, candidate) : candidate;
    const epoch = previous ? previous.epoch + (compatible ? 0 : 1) : 0;
    if (retain) nextBindings.set(gesture, { binding, epoch });
    const key = renderMode === 'custom' ? JSON.stringify([gesture, epoch]) : gesture;
    controls.set(aff, { binding, key, epoch });
  }
  useLayoutEffect(() => {
    retained.current = nextBindings;
  }, [nextBindings]);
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
    const keys = new Set([...controls.values()].map(({ key }) => key));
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
  }, [controls, onActiveChange, publishBuryArm, renderMode]);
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
  const pageBars: Cover[] = affordances
    .filter((aff) => aff.kind === 'click' && unscopedAffordanceId(aff.id).startsWith('page:'))
    .map((aff) => ({ rect: aff.rect, depth: affordancePaintDepth(aff) }));
  const paneDepth = (id: string) => {
    const placed = placements?.get(id as NodeId);
    return placed && (paneDepths?.get(id as NodeId) ?? Math.round(placed.z));
  };
  const frozen: { x: Cover[]; y: Cover[] } = { x: [], y: [] };
  if (placements && sticky && visible) {
    for (const [id, inset] of sticky) {
      const placed = placements.get(id);
      if (!placed || !(placed.w > 0 && placed.h > 0)) continue;
      const cover = { rect: stuckRect(placed, inset, visible), depth: paneDepth(id)! };
      if (inset.x !== undefined) frozen.x.push(cover);
      if (inset.y !== undefined) frozen.y.push(cover);
    }
  }
  /**
   * The frozen panes a handle scrolls beneath. That is decided by the panes it belongs to,
   * lowest first: a grid lifts a column's seam over the heading row it crosses, and it still
   * passes under a frozen column. A handle that names no placed pane passes under them all.
   */
  const frozenOver = (aff: Affordance, axis: 'x' | 'y'): Rect[] => {
    if (frozen[axis].length === 0 || aff.sticky?.[axis] !== undefined) return [];
    let own = Number.POSITIVE_INFINITY;
    if (aff.childId !== undefined) own = paneDepth(aff.childId) ?? own;
    for (const id of aff.affects ?? []) own = Math.min(own, paneDepth(id) ?? own);
    const covers =
      own === Number.POSITIVE_INFINITY
        ? frozen[axis]
        : frozen[axis].filter(({ depth }) => depth >= own);
    return covers.map(({ rect }) => rect);
  };
  /** Each handle where it is drawn, and what is left of it past the frozen panes. */
  const keyboardGroups = new Map<string, { index: number; exposed: boolean }>();
  const drawn = ordered.map((aff, index) => {
    const across = seamAxis(aff);
    const rect = shownAt(aff.rect, aff.sticky);
    const bands = across ? frozenOver(aff, across) : [];
    const shown = across ? clipUnderBands(rect, across, bands, aff.sticky, visible) : rect;
    const id = unscopedAffordanceId(aff.id);
    const group =
      aff.keyboardGroup === undefined
        ? undefined
        : aff.id.slice(0, aff.id.length - id.length) + aff.keyboardGroup;
    if (tabStop && group !== undefined) {
      const holder = keyboardGroups.get(group);
      const exposed = shown.w > 0 && shown.h > 0;
      if (!holder || (!holder.exposed && exposed)) keyboardGroups.set(group, { index, exposed });
    }
    return { across, rect, bands, shown, depth: affordancePaintDepth(aff), id, group };
  });
  // The seams and reveals that can hide a reveal, by what of them is still drawn.
  const seams: { x: Cover[]; y: Cover[] } = { x: [], y: [] };
  const reveals: { x: Cover[]; y: Cover[] } = { x: [], y: [] };
  for (const [index, aff] of ordered.entries()) {
    const { across, shown, depth } = drawn[index]!;
    if (!across || aff.reveal || !aff.kind.startsWith('resize-')) continue;
    if (shown.w > 0 && shown.h > 0) seams[across].push({ rect: shown, depth });
  }
  return (
    <>
      {ordered.map((placed, index) => {
        const { across, rect, bands, shown, depth, id, group } = drawn[index]!;
        const aff = shown === placed.rect ? placed : { ...placed, rect: shown };
        const reveal = aff.reveal;
        const { binding, key, epoch } = controls.get(placed)!;
        // The store can hold a replacement for what this control still shows.
        const isLive = () =>
          isBound(binding, containerBinding(store, store.truth, parentId, registry), store.truth);
        const canCommit = () =>
          isLive() &&
          reveal !== undefined &&
          (parentId === undefined ||
            store.truth.getNode(reveal.id as NodeId)?.membership?.parentId === parentId) &&
          (permitsReveal?.(aff) ?? true);
        // A frozen handle shifts on screen; its strategy still sees the unscrolled track.
        const offsetX = rect.x - placed.rect.x;
        const offsetY = rect.y - placed.rect.y;
        const dispatchAtTrack: ContainerLayout['dispatchAffordance'] = (event, ...rest) => {
          // A built-in resize handle checks its own press, once for each sample.
          if ((renderMode === 'custom' || event.kind === 'click') && !isLive()) {
            trace('dnd', `press on ${aff.id} refused: the store holds a replacement`);
            return;
          }
          if (event.kind === 'click' && aff.kind === 'click' && event.affordanceId === aff.id) {
            const [written, held, permits, onDispatched, log] = rest;
            const id = aff.childId as NodeId | undefined;
            const lifecycle = id === undefined ? undefined : store.truth.getNode(id)?.lifecycle;
            const raises =
              lifecycle && !unscopedAffordanceId(aff.id).startsWith(DESKTOP_DEPTH_PREFIX);
            return dispatch(
              event,
              written,
              held,
              // The live layout can already give this id another action.
              (live) =>
                (live === undefined ||
                  (live.childId === id && clickAction(live) === binding.action)) &&
                (permits?.(live) ?? true),
              (live) => {
                if (raises && store.truth.getNode(id!)?.lifecycle === lifecycle) {
                  raiseOnPress(store, live, parentId);
                }
                onDispatched?.(live);
              },
              log,
            );
          }
          if (renderMode === 'custom' && event.kind === 'drag' && event.affordanceId === aff.id) {
            const permits = rest[2];
            rest[2] = (live) =>
              live !== undefined &&
              live.kind === binding.kind &&
              signaturesMatch(binding.buryAction, buryActionOf(live)) &&
              matchesParticipants(store.truth, live, binding.panes) &&
              (permits?.(live) ?? true);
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
          const covers = [...bands];
          if (aff.reveal) {
            for (const cover of [...seams[across], ...reveals[across]]) {
              if (cover.depth >= depth) covers.push(cover.rect);
            }
            reveals[across].push({ rect: shown, depth });
          }
          if (covers.length > 0) {
            clipHitArea = (hit) =>
              covers.reduce((r, band) => clipFrozenHit(r, shown, across, band), hit);
          }
        }
        const canTab =
          tabStop && (group === undefined || keyboardGroups.get(group)?.index === index);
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
            store={store}
            affordance={aff}
            dispatch={dispatchAtTrack}
            tabStop={canTab}
            hitPad={hitPad}
            clipHitArea={clipHitArea}
            reveal={
              reveal
                ? () => {
                    if (canCommit()) commitReveal(store, aff, parentId);
                  }
                : undefined
            }
            onArm={onBuryArmChange}
            onActive={(active, finalResize, writes) =>
              reportActive(key, aff, active, finalResize, writes)
            }
          />
        ) : aff.kind === 'click' ? (
          <ClickAffordance
            key={key}
            affordance={aff}
            epoch={epoch}
            dispatch={dispatchAtTrack}
            tabStop={canTab}
            label={affordanceLabel(store, aff)}
          />
        ) : reveal ? (
          <RevealHandle
            key={key}
            affordance={aff}
            binding={binding}
            store={store}
            parentId={parentId}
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
            onActiveChange={(active, finalResize, writes) =>
              reportActive(key, aff, active, finalResize, writes)
            }
            onBuryArmChange={onBuryArmChange}
            canBury={permitsBury}
            canCommitBury={permitsBuryCommit}
            clipHitArea={clipHitArea}
            writePlacement={writePlacement}
            isLive={isLive}
            childRect={child && shownAt(child, childInset)}
          />
        );
      })}
    </>
  );
}

/** One press of Enter or Space. The browser clicks for it, and again for each repeat of a held Enter. */
interface KeyPress {
  released?: boolean;
  /** Whether it has clicked, never began here, or its control has changed. It clicks
   *  no more until its keyup. */
  spent: boolean;
}

interface ClickAffordanceProps {
  affordance: Affordance;
  epoch: number;
  dispatch: ContainerLayout['dispatchAffordance'];
  tabStop: boolean;
  label: string | undefined;
}

/** A `click` affordance: an empty native button, which sends one `'click'` event
 *  per press from the pointer, Enter or Space. The chrome beneath draws it. */
function ClickAffordance({ affordance, epoch, dispatch, tabStop, label }: ClickAffordanceProps) {
  const [pressed] = useState(() => new Set<number | undefined>());
  const keyed = useRef<Partial<Record<'Enter' | ' ', KeyPress>>>({});
  const rendered = useRef(epoch);
  useLayoutEffect(() => {
    const before = rendered.current;
    rendered.current = epoch;
    if (before === epoch) return;
    pressed.clear();
    const { Enter, ' ': space } = keyed.current;
    if (Enter) Enter.spent = true;
    if (space) space.spent = true;
  }, [epoch, pressed]);
  const press = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) {
      const pointer = (event.nativeEvent as Partial<PointerEvent>).pointerId;
      // Older browsers deliver mouse clicks without a pointer ID.
      if (!pressed.delete(pointer ?? pressed.values().next().value)) return;
    } else {
      const { Enter, ' ': space } = keyed.current;
      const keyPress = space?.released ? space : (Enter ?? space);
      if (keyPress?.spent) return;
      if (keyPress) keyPress.spent = true;
    }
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
        if (event.button === 0) pressed.add(event.pointerId);
      }}
      onPointerCancel={(event) => {
        pressed.delete(event.pointerId);
      }}
      onKeyDown={(event) => {
        const { key, repeat } = event;
        if (key !== 'Enter' && key !== ' ') return;
        // A repeat with no press here is of a key that went down on another control.
        if (repeat) keyed.current[key] ??= { spent: true };
        else keyed.current[key] = { spent: false };
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter') {
          delete keyed.current.Enter;
        } else if (event.key === ' ') {
          // The browser clicks for Space just after keyup.
          const press = keyed.current[' '];
          if (!press) return;
          press.released = true;
          setTimeout(() => {
            if (keyed.current[' '] === press) delete keyed.current[' '];
          });
        }
      }}
      onBlur={() => {
        keyed.current = {};
      }}
      onClick={press}
      draggable={false}
      onDragStart={preventNativeDrag}
    />
  );
}
