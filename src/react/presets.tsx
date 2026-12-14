import {
  type CSSProperties,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type ChildSort, preserveStoreOrder } from '../child-sort.js';
import { readDropConfig, readRaiseConfig, readReorderConfig } from '../container-config.js';
import type { AcceptPolicy } from '../dnd/DragEngine.js';
import type { EdgeScrollOptions } from '../dnd/edgeScroll.js';
import type {
  DropIntent,
  FitMode,
  Node,
  NodeHints,
  NodeId,
  PlacementCommit,
  Store,
  View,
} from '../index.js';
import {
  accessibleName,
  createNode,
  reconcileChildOrder,
  reconcileContainerConfig,
  reconcileContainerState,
  reconcileHints,
  reconcilePinned,
  reconcilePlacement,
  stuckRect,
  toLayoutScroll,
} from '../index.js';
import type { LockSet } from '../lock.js';
import { buryArmed, clickRaiseHandler } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderer } from './affordances.js';
import { DragHandle } from './dnd/DragHandle.js';
import { type DropIntentContext, useDropIntentTarget } from './dnd/useDropIntentTarget.js';
import {
  type DropPreviewState,
  type SplitPreviewMode,
  splitPreviewStyle,
  useDropPreview,
} from './dnd/useDropPreview.js';
import { useReorderSources } from './dnd/useReorderSources.js';
import { useFocusBinding } from './focus/FocusProvider.js';
import { useFlowGeometry } from './focus/useFlowGeometry.js';
import { usePublishGeometry } from './focus/usePublishGeometry.js';
import { useChildren, useFocusedNode, useNodeSelector } from './hooks.js';
import {
  type LayoutInfo,
  LayoutScope,
  type Rect,
  useIsUnplaced,
  useLayoutContext,
  useLayoutForSelf,
} from './LayoutContext.js';
import { MeasuredContent } from './measure.js';
import { ChildRegistryContext, ParentScope, useChildRegistry } from './ParentContext.js';
import { useStore } from './Provider.js';
import { writeDuringRender } from './renderWrites.js';
import { ResizeGestureContext } from './resize-gesture.js';
import { useOptionalStrategyRegistry } from './strategies.js';
import {
  type ContainerLayout,
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  placedPaneStyle,
  scrollExtentStyle,
  settleTransition,
  useContainerLayout,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewStyle,
} from './useContainerLayout.js';
import { JSX_OWNER_META_KEY, useNodeBinding } from './useNodeBinding.js';
import { useSettle } from './useSettle.js';

interface CommonBindingProps {
  id?: NodeId;
  parentId?: NodeId;
  order?: number;
  meta?: Record<string, unknown>;
  placement?: Record<string, unknown>;
  /** Layout hints a strategy reads: `minSize`, `maxSize`, `preferredSize`, and
   *  `sizing` for content-measured axes. Reconciled on change. */
  hints?: NodeHints;
  /** `true` hides the node and `false` shows it, on every render. Unset, it is
   *  shown on mount and later hides and shows are left to whoever makes them. */
  hidden?: boolean;
  /** On unmount, move this node's children here instead of destroying them
   *  with it, as `store.unregisterNode(id, { rehome })` does. Ignored when the
   *  target is gone, holds no children, or sits inside this node. */
  rehome?: NodeId;
  /** When true, registers this preset's wrapper element as a drop target so
   *  consumers can drag items into it. The element must have a container
   *  capability (Zone always does; Panel needs the `container` prop). */
  acceptsDrops?: boolean;
  /** Let a drop onto the middle of a child stack the two into one tabbed
   *  container. Off by default, like `<Container stackOnDrop>`: the gesture
   *  restructures the tree. Requires `acceptsDrops`. Unset, it falls back to
   *  `config.drop.stack`. */
  stackOnDrop?: boolean;
  /** Let a drop in a cross-axis band of a child split that child's slot into a
   *  two-pane strip. Off by default. Requires `acceptsDrops`. Unset, it falls
   *  back to `config.drop.split`. */
  splitOnDrop?: boolean;
  /**
   * What a prospective split draws, on a preset that hosts a layout — the
   * `<Container splitPreview>` contract. `'layout'`, the default, shrinks the
   * onto-pane to the half it will actually get and puts the dragged node in
   * the other; `'element'` shades that half over the un-shrunk pane; `'none'`
   * draws nothing.
   *
   * Inert on a preset placing nothing itself: with CSS arranging the children
   * there is no geometry to shrink or shade.
   */
  splitPreview?: SplitPreviewMode;
  /**
   * The element that scrolls this preset's content — the wrapper carrying
   * `overflow: auto`, not the preset's own box. Reports its offset so a pane's
   * visible position is what keyboard navigation compares, and gives a drag
   * held near that wrapper's edge something to scroll.
   */
  scrollRef?: RefObject<Element | null>;
  /** Ramp shape for that edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions;
  /** Replace the built-in drop hit-test — the callback `<Container dropIntent>`
   *  takes, on the preset that hosts the layout. */
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
  /** Override this preset's drop acceptance — the callback `<Container acceptPolicy>`
   *  takes. Runs on every drag `pointermove`. */
  acceptPolicy?: AcceptPolicy;
  /** Permissions restricting what the user may do to this node. `true` locks
   *  every supported axis except `hide`, which must be named explicitly. */
  lock?: boolean | LockSet;
  /** Hold a slot in the parent's childOrder. `true` holds the current index. */
  pinned?: boolean | number;
}

interface PresentationalProps {
  className?: string;
  style?: CSSProperties;
  title?: ReactNode;
  children?: ReactNode;
  'data-testid'?: string;
}

/** The scope a container preset placing nothing publishes to its children. */
const NO_LAYOUT: LayoutInfo = { placements: new Map(), unplaced: [], settleMs: 0 };

/** The pane an armed seam would bury, published by the preset that owns
 *  the affordance layer and read by that pane's own shell. Internal — a preset's
 *  children render their own wrappers, so a prop cannot reach them. */
const BuryArmContext = createContext<NodeId | null>(null);

function compose(...parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** Build an object containing only keys whose values are not undefined.
 *  Needed because tsconfig has `exactOptionalPropertyTypes: true`. */
function defined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** Collects a preset's drop-related props into the bag `PresetShell` forwards
 *  to `useDropIntentTarget` — one place a new drop prop or preset variant has
 *  to reach, instead of four call sites that can silently diverge. */
function dropBag(
  props: CommonBindingProps,
  layout?: Pick<ContainerLayout, 'cellAt' | 'mode'>,
): PresetShellProps['drop'] {
  return defined({
    stackOnDrop: props.stackOnDrop,
    splitOnDrop: props.splitOnDrop,
    dropIntent: props.dropIntent,
    acceptPolicy: props.acceptPolicy,
    scrollRef: props.scrollRef,
    edgeScroll: props.edgeScroll,
    hostsLayout: layout?.mode === 'placed' ? true : undefined,
    cellAt: layout?.cellAt,
  });
}

/** Forces a re-render when `targetId`'s lock changes. Nothing else re-renders
 *  the caller on a bare lock flip, so a render-time reconcile gated on
 *  `isLocked(targetId, ...)` would otherwise stay stuck after an unlock. */
function useForceRerenderOnLockChange(store: Store, targetId: NodeId | undefined): void {
  const [, forceRerender] = useState(0);
  useEffect(() => {
    if (targetId === undefined) return;
    return store.events.on('node.lockChanged', (e) => {
      if (e.id === targetId) forceRerender((t) => t + 1);
    });
  }, [store, targetId]);
}

function reconcileStrategy(store: Store, id: NodeId, next: string, prev: string): string {
  if (prev === next || store.isLocked(id, 'arrange')) return prev;
  store.setStrategy(id, next);
  return next;
}

/** Seam-rendering knobs shared by the presets that can host a layout. Mirrors
 *  the same-named props on `<Container>`; see those for the full contract. */
interface AffordanceHostProps {
  /** Render the strategy's affordances (e.g. strip's resize gutter). Pass a
   *  function to fully replace the built-in handle per affordance. */
  affordances?: boolean | AffordanceRenderer;
  /** Pad the hit area by this many pixels perpendicular to the gutter, so a
   *  4px seam is easier to grab. Default 4. */
  affordanceHitPad?: number;
  /** Pixels an arrow key moves a focused seam. `Home` / `End` jump to its
   *  reported minimum / maximum instead. Default 8. */
  affordanceKeyStep?: number;
  /** Whether seams are tab stops. Default true. */
  affordanceTabStops?: boolean;
}

/* ---------- Panel ---------- */

/** Props for {@link Panel}. */
export interface PanelProps extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  /** Promotes this panel to a container with the given strategy. Lets it host
   *  nested presets (`<Panel container={...}><Panel /></Panel>`). When absent,
   *  Panel is a leaf — nested presets will fail with "parent has no container".
   *  `config` reconciles the way `<Zone config>` does. */
  container?: { strategyId: string; config?: unknown };
  /** When true, wraps the panel's rendered content in a DragHandle so the
   *  user can drag this panel to another acceptsDrops target. */
  draggable?: boolean;
  /**
   * Makes this panel's placement controlled: a seam drag hands the bag it
   * would have written here instead of committing it, and the panel renders
   * whatever `placement` the host feeds back. The controlled counterpart to
   * declaring `placement` and letting the store own it.
   *
   * Without this, a declared `placement` is re-forced on every render and a
   * drag is reverted on the next one — declare one or the other, not both.
   */
  onPlacementChange?: PlacementCommit;
  /**
   * Settle animation duration in ms for children moving between placements,
   * when `container` gives this panel a layout to run. Default 150. Set to 0
   * to disable.
   */
  settleMs?: number;
}

/** Registers `commit` as `id`'s placement control on whichever container is
 *  providing layout above. Absent context (a Panel outside a laid-out parent)
 *  is a no-op rather than an error — the same component renders both ways. */
function usePlacementControl(id: NodeId, commit: PlacementCommit | undefined): void {
  const { registerPlacementControl } = useLayoutContext();
  const latest = useRef(commit);
  latest.current = commit;
  // Registration turns on the presence of a handler, not its identity: an
  // inline arrow is a new function every render, and depending on it would
  // unregister and re-register the control on each one. The ref keeps the
  // call current without that churn.
  const enabled = commit !== undefined;
  useEffect(() => {
    if (!enabled || !registerPlacementControl) return;
    return registerPlacementControl(id, (next, change) => latest.current?.(next, change));
  }, [id, registerPlacementControl, enabled]);
}

/** The measurement box a node's `hints.sizing` asks for, bound to whichever
 *  container is providing layout above. Read before this preset provides a
 *  scope of its own, so a nested container measures against its parent. */
function useMeasure(id: NodeId, parent: LayoutInfo): PresetShellProps['measure'] {
  const sizing = useNodeSelector(id, (node) => node.hints?.sizing);
  if (!parent.observeNatural && !parent.preserveChildBoxes) return undefined;
  return {
    observe: sizing ? parent.observeNatural : undefined,
    widthByContent: sizing?.w === 'content',
  };
}

/**
 * A leaf node preset: focusable, optionally draggable, and rendered at
 * whatever rect its parent's strategy assigns. Needs a parent, whether from
 * enclosing JSX or an explicit `parentId`.
 *
 * Pass `container` to promote it to a container that hosts nested presets —
 * that, not a separate component, is how "a tray inside a window" is built.
 * @group Components
 */
export function Panel(props: PanelProps) {
  const declaredConfig = useRef<unknown>(props.container?.config ?? {});
  const declaredStrategy = useRef(props.container?.strategyId);
  const { id } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'panel',
    lifecycle: lifecycleFor(props.hidden),
    factory: (id, parentId) => {
      if (!parentId) {
        throw new Error(
          `windease: <Panel id="${id}"> needs a parent — wrap it in a <Zone> or pass parentId explicitly.`,
        );
      }
      return createNode({
        id,
        parentId,
        focus: true,
        kind: 'panel',
        meta: props.meta,
        placement: props.placement,
        hints: props.hints,
        order: props.order,
        ...(props.container
          ? {
              container: {
                strategyId: props.container.strategyId,
                config: props.container.config ?? {},
              },
            }
          : null),
      });
    },
    reconcile: (store, id) => {
      makeReconciler(props)(store, id);
      if (props.container) {
        declaredStrategy.current = reconcileStrategy(
          store,
          id,
          props.container.strategyId,
          declaredStrategy.current ?? props.container.strategyId,
        );
        declaredConfig.current = reconcileContainerConfig(
          store,
          id,
          props.container.config ?? {},
          declaredConfig.current,
        );
      }
    },
  });

  // A pending `pinned` prop that skipped because the parent was arrange-
  // locked, or a container config skipped under this node's own lock, needs a
  // re-render on unlock to re-run the reconcile above.
  const store = useStore();
  const container = props.container;
  const node = store.getNodeTruth(id);
  if (container && node && !node.container) {
    // A child registering in this render needs the capability in place.
    writeDuringRender(() =>
      store.ensureContainer(id, container.strategyId, container.config ?? {}),
    );
    declaredStrategy.current = container.strategyId;
    declaredConfig.current = container.config ?? {};
  }
  useForceRerenderOnLockChange(store, store.getNode(id)?.membership?.parentId);
  useForceRerenderOnLockChange(store, props.container ? id : undefined);
  usePlacementControl(id, props.onPlacementChange);
  // Read the parent's scope here, before PanelWithLayout provides its own.
  const measure = useMeasure(id, useLayoutContext());

  const registry = useOptionalStrategyRegistry();
  const strategyId = store.getNodeTruth(id)?.container?.strategyId;
  const hostsLayout = !!props.container && !!strategyId && !!registry && registry.has(strategyId);
  return <PanelShell {...props} id={id} measure={measure} hostsLayout={hostsLayout} />;
}

interface PanelShellProps extends PanelProps {
  id: NodeId;
  measure: PresetShellProps['measure'];
  hostsLayout: boolean;
}

/** Keep pane content mounted as a panel gains a strategy and starts laying out its children. */
function PanelShell(props: PanelShellProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout', ref);
  const layout = useContainerLayout(
    props.id,
    ref,
    undefined,
    dropPreview.preview,
    undefined,
    props.hostsLayout,
  );
  usePublishGeometry(props.id, ref, layout, props.scrollRef, props.hostsLayout);
  useScrollOffset(props.scrollRef, layout.observeScroll);
  const store = useStore();
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  // Sticky children hold against the scroll in layout pixels, inside the view.
  const layoutScroll = toLayoutScroll(layout.scroll, layout.view);
  const layoutInfo: LayoutInfo = {
    placements: layout.placements,
    unplaced: layout.unplaced,
    settleMs,
    registerPlacementControl: layout.registerPlacementControl,
    observeNatural: layout.observeNatural,
    mode: layout.mode,
  };
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  const panelStyle: CSSProperties | undefined = props.hostsLayout
    ? {
        position: 'relative',
        ...scrollExtentStyle(layout),
        ...props.style,
      }
    : props.style;
  useOverflowOrigin(props.scrollRef, panelStyle ?? {});

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={props.hostsLayout ? layoutInfo : undefined}
        kind="panel"
        id={props.id}
        className={props.className}
        style={panelStyle}
        title={props.title}
        testId={props['data-testid']}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, props.hostsLayout ? layout : undefined)}
        measure={props.measure}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
      >
        {props.draggable ? (
          <DragHandle nodeId={props.id} ownsChildren={props.container !== undefined}>
            {props.children}
          </DragHandle>
        ) : (
          props.children
        )}
        <SplitPreview placements={layout.placements} state={dropPreview} />
        <AffordanceLayer
          render={props.hostsLayout ? (props.affordances ?? false) : false}
          affordances={layout.affordances}
          dispatch={layout.dispatchAffordance}
          store={store}
          hitPad={props.affordanceHitPad ?? 4}
          keyStep={props.affordanceKeyStep ?? 8}
          tabStop={props.affordanceTabStops ?? true}
          onActiveChange={setDraggingAffordanceId}
          onBuryArmChange={setBuryArmedId}
          scroll={layoutScroll}
          placements={layout.placements}
          sticky={layout.sticky}
          writePlacement={layout.writePlacement}
        />
      </PresetShell>
    </ResizeGestureContext.Provider>
  );
}

/* ---------- Zone ---------- */

/** Props for {@link Zone}. */
export interface ZoneProps extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  strategyId?: string;
  /** Config for this zone's strategy. Reconciled against what the last render
   *  declared: a changed key is applied and a dropped one deleted, while a key
   *  a gesture wrote — a stack's `activeId` — is left alone. */
  config?: unknown;
  viewport?: { w: number; h: number };
  /** Pan and zoom the laid-out box — the `<Container view>` contract. */
  view?: View;
  /** Scale the designed `viewport` to fit the space the zone is shown in —
   *  the `<Container fit>` contract. Overrides `view`. */
  fit?: FitMode;
  /** Let the `fit` frame show what the fitted box puts outside it — the
   *  `<Container unclipped>` contract. */
  unclipped?: boolean;
  state?: unknown;
  sort?: ChildSort;
  /**
   * Settle animation duration in ms for children moving between
   * strategy-computed placements. Default 150. Set to 0 to disable.
   */
  settleMs?: number;
  /**
   * Optional renderer for children that exist in the store but were NOT
   * declared as JSX siblings (i.e. added imperatively via
   * `store.registerNode`). Receives the node; the returned ReactNode is
   * wrapped in an absolute-positioned box at the strategy-computed rect.
   * When omitted, imperative-only children still occupy a strategy slot
   * but render no DOM — preserves previous behavior.
   */
  renderImperative?: (node: Node) => ReactNode;
  /**
   * Overrides the `kind` label, which drives the wrapper class and
   * `ChromeMap` dispatch — pass `kind="group"` for the old removed group preset.
   */
  kind?: string;
}

/**
 * A container preset: runs a layout strategy over its children and places
 * them. Used without `parentId` it is a root; given one it nests, which is how
 * a group is expressed (`<Zone parentId kind="group">`) — there is no separate
 * Group component.
 * @group Components
 */
export function Zone(props: ZoneProps) {
  // The config this component last declared. The factory writes the first one,
  // so the reconcile below sees a change only when the prop itself moves.
  const declaredConfig = useRef<unknown>(props.config ?? {});
  const declaredStrategy = useRef(props.strategyId ?? 'flow');
  const declaredRender = useRef(props.hints?.render);
  const { id } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'zone',
    lifecycle: lifecycleFor(props.hidden),
    factory: (id, parentId) => {
      // A flow zone never runs a strategy, so demanding an id for one would be
      // asking the consumer to name something that is then ignored.
      const flow = props.hints?.render === 'flow';
      if (!props.strategyId && !flow) {
        throw new Error(`windease: <Zone id="${id}"> requires a strategyId prop.`);
      }
      return createNode({
        id,
        kind: props.kind ?? 'zone',
        container: { strategyId: props.strategyId ?? 'flow', config: props.config ?? {} },
        parentId: parentId ?? undefined,
        meta: props.meta,
        hints: props.hints,
        order: props.order,
      });
    },
    reconcile: (store, id) => {
      const base = makeReconciler(props);
      base(store, id);
      if (declaredRender.current !== undefined && props.hints?.render === undefined) {
        store.setHints(id, { render: undefined });
      }
      declaredRender.current = props.hints?.render;
      declaredStrategy.current = reconcileStrategy(
        store,
        id,
        props.strategyId ?? 'flow',
        declaredStrategy.current,
      );
      if (props.state !== undefined) reconcileContainerState(store, id, props.state);
      declaredConfig.current = reconcileContainerConfig(
        store,
        id,
        props.config ?? {},
        declaredConfig.current,
      );
    },
  });

  const registry = useOptionalStrategyRegistry();
  const store = useStore();
  const strategyId = store.getNode(id)?.container?.strategyId;
  // A flow zone takes the plain path even with its strategy registered: the
  // hint is the declaration, not the absence of a registry entry.
  const canProvideLayout =
    props.hints?.render !== 'flow' && !!strategyId && !!registry && registry.has(strategyId);
  // A config skipped under this zone's arrange lock applies on the unlock render.
  useForceRerenderOnLockChange(store, id);
  useForceRerenderOnLockChange(store, store.getNode(id)?.membership?.parentId);
  // Read the parent's scope here, before the shell provides its own.
  const measure = useMeasure(id, useLayoutContext());
  return <ZoneShell {...props} id={id} measure={measure} placesChildren={canProvideLayout} />;
}

function composeZoneStyle(props: ZoneProps): CSSProperties {
  return {
    ...(props.viewport ? { width: props.viewport.w, height: props.viewport.h } : null),
    ...props.style,
  };
}

interface ZoneShellProps extends ZoneProps {
  id: NodeId;
  measure: PresetShellProps['measure'];
  placesChildren: boolean;
}

/** The same React shell owns descendants as a zone enters and leaves layout. */
function ZoneShell(props: ZoneShellProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout', ref);
  const layout = useContainerLayout(
    props.id,
    ref,
    props.viewport,
    dropPreview.preview,
    undefined,
    props.placesChildren,
  );
  useViewBinding(layout.setView, props.view, props.fit, frameRef, props.viewport);
  useScrollOffset(props.scrollRef, layout.observeScroll);
  const store = useStore();
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  // Sticky children hold against the scroll in layout pixels, inside the view.
  const layoutScroll = toLayoutScroll(layout.scroll, layout.view);
  const layoutInfo: LayoutInfo = {
    placements: layout.placements,
    unplaced: layout.unplaced,
    settleMs,
    registerPlacementControl: layout.registerPlacementControl,
    mode: layout.mode,
    preserveChildBoxes: props.strategyId !== undefined,
  };
  if (props.placesChildren) layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  // When this Zone is itself absolute-positioned by a parent strategy, our
  // wrapper div is the absolute box and PresetShell's div needs to fill it
  // and serve as the positioned ancestor for descendants. When the Zone is
  // a root, the viewport prop (or style) sets its size.
  const zoneStyle: CSSProperties = props.placesChildren
    ? {
        position: 'relative',
        ...(props.fit ? FITTED_BOX : null),
        ...(props.viewport ? { width: props.viewport.w, height: props.viewport.h } : null),
        ...scrollExtentStyle(layout, props.fit),
        ...viewStyle(layout.view),
        ...props.style,
      }
    : composeZoneStyle(props);
  useOverflowOrigin(props.scrollRef, zoneStyle);

  // Render store-only (imperative) children if the consumer provided a
  // renderer. We subscribe to children here AND in PresetShell (the latter
  // is needed for sibling-order reconciliation); the duplicate subscription
  // is cheap and keeps both responsibilities co-located with their use.
  const allChildren = useChildren(props.id);
  const renderImperative = props.renderImperative;
  const placements = useMemo(() => {
    if (renderImperative) return layout.placements;
    const result = new Map(layout.placements);
    for (const child of allChildren) {
      if (!child.meta?.[JSX_OWNER_META_KEY]) result.delete(child.id);
    }
    return result;
  }, [allChildren, layout.placements, renderImperative]);
  usePublishGeometry(props.id, ref, { ...layout, placements }, props.scrollRef);
  const focusBinding = useFocusBinding();
  const focusedId = useFocusedNode()?.id;
  const rovingId = focusBinding?.entryId ?? focusedId;
  const imperativeRenders = useMemo(() => {
    if (!renderImperative) return null;
    const out: ReactNode[] = [];
    for (const node of allChildren) {
      const meta = node.meta as Record<string, unknown> | undefined;
      if (meta?.[JSX_OWNER_META_KEY]) continue;
      const rect = layout.placements.get(node.id);
      if (!rect) continue;
      out.push(
        <AbsoluteWrapper
          key={`imp-${node.id}`}
          rect={rect}
          selfId={node.id}
          parentId={props.id}
          nodeId={node.id}
          previewSource={layoutInfo.previewSourceId === node.id}
          clickRaise={clickRaiseHandler(store, props.id, node.id)}
          name={node.focus ? accessibleName(store, node.id) : undefined}
          tabIndex={node.focus ? (rovingId === node.id ? 0 : -1) : undefined}
        >
          {node.hints?.sizing ? (
            <MeasuredContent
              id={node.id}
              widthByContent={node.hints.sizing.w === 'content'}
              observe={layout.observeNatural}
            >
              {renderImperative(node)}
            </MeasuredContent>
          ) : (
            renderImperative(node)
          )}
        </AbsoluteWrapper>,
      );
    }
    return out;
  }, [
    renderImperative,
    allChildren,
    layout.placements,
    layout.observeNatural,
    layoutInfo.previewSourceId,
    props.id,
    rovingId,
    store,
  ]);

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={layoutInfo}
        kind={props.kind ?? 'zone'}
        id={props.id}
        className={props.className}
        style={zoneStyle}
        title={props.title}
        testId={props['data-testid']}
        sort={props.sort}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, props.placesChildren ? layout : undefined)}
        measure={props.measure}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
        frame={
          props.viewport || props.fit
            ? {
                ref: frameRef,
                style: props.fit
                  ? fitFrameStyle(props.fit, props.viewport, layout.view, props.unclipped)
                  : { display: 'contents' },
              }
            : undefined
        }
      >
        {props.children}
        {imperativeRenders}
        <SplitPreview placements={layout.placements} state={dropPreview} />
        <AffordanceLayer
          render={props.placesChildren ? (props.affordances ?? false) : false}
          affordances={layout.affordances}
          dispatch={layout.dispatchAffordance}
          store={store}
          hitPad={props.affordanceHitPad ?? 4}
          keyStep={props.affordanceKeyStep ?? 8}
          tabStop={props.affordanceTabStops ?? true}
          onActiveChange={setDraggingAffordanceId}
          onBuryArmChange={setBuryArmedId}
          scroll={layoutScroll}
          placements={layout.placements}
          sticky={layout.sticky}
          writePlacement={layout.writePlacement}
        />
      </PresetShell>
    </ResizeGestureContext.Provider>
  );
}

/* ---------- Shared ---------- */

function makeReconciler(props: CommonBindingProps) {
  return (store: Store, id: NodeId) => {
    if (props.meta !== undefined) {
      // setMeta is a patch (not a replace), so the JSX_OWNER_META_KEY marker
      // stamped by useNodeBinding survives untouched.
      store.setMeta(id, props.meta);
    }
    if (props.hints !== undefined) reconcileHints(store, id, props.hints);
    if (props.placement !== undefined && store.getNodeTruth(id)?.membership) {
      reconcilePlacement(store, id, props.placement);
    }
    if (props.lock !== undefined) store.setLock(id, props.lock);
    if (props.pinned !== undefined) reconcilePinned(store, id, props.pinned);
  };
}

/** The `hidden` prop, applied to the store. Passed to `useNodeBinding` as its
 *  `lifecycle`, so it runs after commit rather than during render. */
function lifecycleFor(hidden: boolean | undefined) {
  return (store: Store, id: NodeId) => {
    // Truth, not the published record: a throttled store can still be
    // publishing the last transition, and resending it is illegal.
    const state = store.getNodeTruth(id)?.lifecycle.state;
    if (state === undefined) return;
    if (hidden) {
      // The lifecycle reaches `hidden` only through `visible`.
      if (state === 'mounted') store.showNode(id);
      if (state !== 'hidden') store.hideNode(id, { force: true });
    } else if (hidden === false || state === 'mounted') {
      // Unset, it shows the node once and leaves later hides to whoever made them.
      if (state !== 'visible') store.showNode(id);
    }
  };
}

interface PresetShellProps {
  kind: string;
  id: NodeId;
  children?: ReactNode | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  title?: ReactNode | undefined;
  testId?: string | undefined;
  sort?: ChildSort | undefined;
  /** Optional ref attached to the wrapper div — used by ZoneWithLayout to
   *  measure the container viewport. */
  innerRef?: RefObject<HTMLDivElement | null> | undefined;
  /** When true, registers the wrapper div as a drop target via
   *  `useDropIntentTarget`. The hook is always called (to preserve hook
   *  order); registration is conditional on this flag. */
  acceptsDrops?: boolean | undefined;
  /** Drop hit-test inputs, from the preset that owns them. `<Container>` runs
   *  the same hook. */
  drop?:
    | {
        stackOnDrop?: boolean | undefined;
        splitOnDrop?: boolean | undefined;
        dropIntent?: ((ctx: DropIntentContext) => DropIntent | undefined) | undefined;
        acceptPolicy?: AcceptPolicy | undefined;
        scrollRef?: RefObject<Element | null> | undefined;
        edgeScroll?: EdgeScrollOptions | undefined;
        /** A strategy places these children. Without one, CSS does, and the
         *  axis is read off the arrangement rather than the config. */
        hostsLayout?: boolean | undefined;
        /** The free cell under a layout-pixel point, read under `drop.cell`. */
        cellAt?: ContainerLayout['cellAt'] | undefined;
      }
    | undefined;
  /** Wraps this preset's content in a measurement box reporting its natural
   *  extent, for a node whose `hints.sizing` asked to be measured. */
  measure?:
    | { observe: ContainerLayout['observeNatural'] | undefined; widthByContent: boolean }
    | undefined;
  /** The pane an armed seam would bury, for a shell that owns an
   *  affordance layer. Published to descendants, never read for this shell —
   *  a seam names one of its own container's children. */
  buryArmedId?: NodeId | null | undefined;
  /** Whether these placements came from a live drop preview, and whether that
   *  preview split a child's slot. The second is read back off the DOM by the
   *  hit-test, which resolves against the un-displaced row while it is set. */
  preview?: { active: boolean; split: boolean } | undefined;
  /**
   * This shell's own layout, published to its descendants. Applied *inside*
   * the wrapper so the shell keeps reading the parent's scope: a container
   * preset that provided its own around itself would look up its rect in its
   * children's map, find nothing, and render unplaced.
   */
  provide?: LayoutInfo | undefined;
  /** A clipping frame around the wrapper, for a fitted zone: measured for the
   *  fit, and placed where the wrapper would have been. */
  frame?: { ref: RefObject<HTMLDivElement | null>; style: CSSProperties } | undefined;
}

/** Wrapper div + ChildRegistry host + ParentContext + sibling-order reconciliation. */
function PresetShell({
  kind,
  id,
  children,
  className,
  style,
  title,
  testId,
  sort,
  innerRef,
  acceptsDrops,
  drop,
  measure,
  buryArmedId,
  preview,
  provide,
  frame,
}: PresetShellProps) {
  // We need a single ref on the wrapper div that serves both layout
  // measurement (innerRef, when provided) and drop-target registration.
  // The hook is always called to keep hook order stable; the `enabled` flag
  // gates the underlying registerDropTarget call.
  const ownRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = innerRef ?? ownRef;
  const store = useStore();
  const ownContainer = store.getNode(id)?.container;
  const ownAxis = (ownContainer?.config as { axis?: 'x' | 'y' } | undefined)?.axis;
  const dropCfg = readDropConfig(ownContainer?.config);
  useDropIntentTarget(id, wrapperRef, {
    enabled: acceptsDrops === true,
    ...(ownAxis ? { axis: ownAxis } : {}),
    ...(ownContainer?.strategyId ? { strategyId: ownContainer.strategyId } : {}),
    isFlow: !drop?.hostsLayout,
    stackOnDrop: drop?.stackOnDrop ?? dropCfg.stack === true,
    splitOnDrop: drop?.splitOnDrop ?? dropCfg.split === true,
    ...(drop?.dropIntent ? { dropIntent: drop.dropIntent } : {}),
    ...(drop?.cellAt && dropCfg.cell === true ? { cellAt: drop.cellAt } : {}),
    ...(drop?.acceptPolicy ? { acceptPolicy: drop.acceptPolicy } : {}),
    ...(drop?.scrollRef ? { scrollRef: drop.scrollRef } : {}),
    ...(drop?.edgeScroll ? { edgeScroll: drop.edgeScroll } : {}),
  });
  const registry = useChildRegistry();
  // Start this render's order observations; memoized children keep their entries.
  registry.reset();

  // Subscribe to children so this component re-renders (and the layout
  // effect re-fires) when imperative siblings appear or disappear.
  const shellChildren = useChildren(id);

  // The plain path runs no strategy, so there are no placements to publish and
  // the children have to be measured for the focus registry instead.
  useFlowGeometry(
    id,
    wrapperRef,
    ownContainer !== undefined && !drop?.hostsLayout,
    shellChildren.map((c) => String(c.id)).join('|'),
  );

  // Same roving tab stop `<Container>` gives the children it renders: without
  // it a preset pane cannot take the caret, so nothing can navigate away from
  // one either. Only a node declaring `focus` is a candidate.
  const focusBinding = useFocusBinding();
  const focusedId = useFocusedNode()?.id ?? null;
  const rovingId = focusBinding?.entryId ?? focusedId;
  const focusable = store.getNode(id)?.focus !== undefined;

  // Subscribe to the resolved label even when none of the shell's layout or
  // lifecycle inputs changed with it.
  const name = useNodeSelector(id, (node) =>
    node.focus === undefined ? undefined : accessibleName(store, id),
  );

  // A pending sibling-order reconciliation that skipped for lock.arrange
  // needs a re-render on unlock to re-run the effect below.
  useForceRerenderOnLockChange(store, id);

  // If a parent container's strategy assigned this node a rect, wrap our
  // DOM in an absolute-positioned box so we render at the right place.
  const selfRect = useLayoutForSelf(id);
  const withheld = useIsUnplaced(id);
  // `hidden`, not "not visible": a node is `mounted` until its first layout
  // effect shows it, and hiding it for that commit would measure it at zero.
  const hidden = useNodeSelector(id, (n) => n.lifecycle.state) === 'hidden';
  const parentLayout = useLayoutContext();
  const isPreviewSource = parentLayout.previewSourceId === id;
  const armedByParent = useContext(BuryArmContext);
  const parentId = useNodeSelector(id, (node) => node.membership?.parentId);
  const reorderSource = useReorderSources(parentId)(id);
  const onClick = clickRaiseHandler(store, parentId, id);

  // After children render and self-report, reconcile sibling order.
  useLayoutEffect(() => {
    const view = store.getContainerView(id);
    if (!view) return; // Not a container (e.g. Panel with no nested presets).
    // Drop reported entries that aren't children of THIS parent: a preset can
    // override parentId to point elsewhere and still report to the nearest
    // ChildRegistry by context. Core drops them too; doing it here keeps the
    // observed list honest about what JSX actually nested.
    const currentSet = new Set(view.childOrder);
    const observed = registry
      .snapshot()
      .filter((e) => currentSet.has(e.id))
      .map((e) => ({ id: e.id, order: e.order }));
    // A container whose children the user reorders or raises owns their
    // arrangement, so declared JSX order would revert it on the next render.
    const userArranged =
      readReorderConfig(ownContainer?.config) !== undefined ||
      readRaiseConfig(ownContainer?.config) !== undefined;
    const effectiveSort = sort ?? (userArranged ? preserveStoreOrder : undefined);
    reconcileChildOrder(store, id, observed, effectiveSort ? { sort: effectiveSort } : undefined);
  });

  const wrapperClass =
    kind === 'panel' ? 'windease-panel' : kind === 'group' ? 'windease-group' : 'windease-zone';
  const headerClass =
    kind === 'group'
      ? 'windease-group__title'
      : kind === 'panel'
        ? 'windease-panel__title'
        : 'windease-zone__title';

  const body = (
    <>
      {title !== undefined && <header className={headerClass}>{title}</header>}
      {children}
    </>
  );
  const armed =
    buryArmedId === undefined ? (
      body
    ) : (
      <BuryArmContext.Provider value={buryArmedId}>{body}</BuryArmContext.Provider>
    );
  // A container placing nothing still scopes its children, so none of them
  // looks itself up in a grandparent's placements.
  const content = (
    <LayoutScope value={provide ?? (ownContainer ? NO_LAYOUT : parentLayout)}>{armed}</LayoutScope>
  );

  // Hidden or withheld: kept mounted, not displayed, and out of the DOM
  // harvests that find panes by `data-node`.
  const concealed = hidden || withheld;
  // A root is never placed, and a pane CSS arranges never gains a rect, so
  // only a pane its parent places keeps a placement box on every render.
  const boxed =
    parentId !== undefined && (parentLayout.mode === 'placed' || parentLayout.preserveChildBoxes);
  const shellStyle = concealed && !boxed ? { ...style, display: 'none' } : style;

  const inner = (
    <ChildRegistryContext.Provider value={registry}>
      <ParentScope parentId={id}>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: click raises the pane; focus raising is a separate keyboard route. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the pane listens to click for stacking, not button activation. */}
        {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label is set only alongside role="group", under the same condition; the rule cannot see through the conditional. */}
        <div
          {...reorderSource}
          onClick={onClick}
          ref={wrapperRef}
          className={compose(wrapperClass, className)}
          style={reorderSource.style ? { ...shellStyle, ...reorderSource.style } : shellStyle}
          data-testid={testId}
          data-node={concealed ? undefined : id}
          data-node-container={id}
          data-preview={preview?.active ? 'true' : undefined}
          data-split-preview={preview?.split ? 'true' : undefined}
          {...buryArmed(armedByParent === id)}
          tabIndex={focusable ? (rovingId === id ? 0 : -1) : undefined}
          role={focusable ? 'group' : undefined}
          aria-label={name}
        >
          {measure ? (
            <MeasuredContent
              id={id}
              widthByContent={measure.widthByContent}
              observe={measure.observe}
            >
              {content}
            </MeasuredContent>
          ) : (
            content
          )}
        </div>
      </ParentScope>
    </ChildRegistryContext.Provider>
  );
  const shell = frame ? (
    <div
      ref={frame.ref}
      className="windease-view-frame"
      style={frame.style}
      data-node-container={parentId}
    >
      {inner}
    </div>
  ) : (
    inner
  );

  if (!boxed) return shell;

  // Placed or not yet, hidden or withheld or not, the box stays: changing the
  // tree shape remounts the subtree, which reloads an iframe, drops component
  // state, and has a descendant preset re-register under a fresh `useId`
  // owner token while the store still holds the old one.
  return (
    <AbsoluteWrapper
      rect={selfRect}
      selfId={id}
      parentId={parentId}
      previewSource={isPreviewSource}
      hidden={concealed}
    >
      {shell}
    </AbsoluteWrapper>
  );
}

/** The shaded half a prospective split would hand the dragged node. Draws
 *  nothing for an insert hover or under `splitPreview: 'none'`. */
function SplitPreview({
  placements,
  state,
}: {
  placements: ReadonlyMap<NodeId, Rect>;
  state: DropPreviewState;
}) {
  const style = splitPreviewStyle(placements, state);
  if (!style) return null;
  return <div className="windease-split-preview" style={style} aria-hidden="true" />;
}

/** Absolute-positioned box that places its child at the strategy-computed
 *  rect. Reads `settleMs` from `LayoutContext` so all siblings animate
 *  consistently. Without a rect it collapses to `display: contents`, leaving
 *  the child exactly where the JSX put it; `hidden` takes it out of rendering
 *  without unmounting it. */
function AbsoluteWrapper({
  rect: placed,
  selfId,
  parentId,
  nodeId,
  previewSource,
  hidden,
  name,
  tabIndex,
  clickRaise,
  children,
}: {
  rect?: Rect | undefined;
  /** The node this box places, for looking up a sticky inset. */
  selfId: NodeId;
  parentId?: NodeId | undefined;
  /** Set when this box is the child's only chrome — an imperative render,
   *  which stamps no `data-node` of its own and would be invisible to every
   *  DOM harvest, the drop hit-test included. */
  nodeId?: NodeId | undefined;
  /** This node is the one in flight, sitting in the rect the drop would give
   *  it. Rendered transparent rather than unmounted: a removed subtree drops
   *  the pointer capture the drag is running on. */
  previewSource?: boolean | undefined;
  /** Hidden or withheld by the strategy: kept mounted, not displayed. */
  hidden?: boolean | undefined;
  name?: string | undefined;
  tabIndex?: number | undefined;
  clickRaise?: (() => void) | undefined;
  children: ReactNode;
}) {
  const { settleMs, sticky, scroll } = useLayoutContext();
  // Only an imperative child's box is its chrome; a preset's shell is its own source.
  const reorderSource = useReorderSources(nodeId ? parentId : undefined)(selfId);
  const stick = sticky?.get(selfId);
  const rect = placed && stick && scroll ? stuckRect(placed, stick, scroll) : placed;
  // Inline `display` rather than a class: the box exists only to hold the tree
  // shape stable, and must vanish from layout even for a consumer who never
  // loaded the stylesheet.
  if (hidden) return <div style={{ display: 'none' }}>{children}</div>;
  // Stamped so the DOM harvest still reads the child as its parent's: it
  // checks a pane's immediate parent.
  if (!rect) {
    return (
      <div style={{ display: 'contents' }} data-node-container={parentId}>
        {children}
      </div>
    );
  }
  const style = placedPaneStyle(rect);
  if (rect.z !== 0) style.zIndex = Math.round(rect.z);
  if (settleMs > 0) style.transition = settleTransition(settleMs, stick !== undefined);
  if (previewSource) style.opacity = 0;
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: click raises the pane; focus raising is a separate keyboard route.
    // biome-ignore lint/a11y/noStaticElementInteractions: the pane listens to click for stacking, not button activation.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label accompanies role="group".
    <div
      {...reorderSource}
      onClick={clickRaise}
      style={{ ...style, ...reorderSource.style }}
      data-node={nodeId}
      tabIndex={tabIndex}
      role={name === undefined ? undefined : 'group'}
      aria-label={name}
      data-node-container={parentId}
      data-preview-source={previewSource ? 'true' : undefined}
    >
      {children}
    </div>
  );
}
