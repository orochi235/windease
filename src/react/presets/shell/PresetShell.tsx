import {
  type CSSProperties,
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { type ChildSort, preserveStoreOrder } from '../../../child-sort.js';
import { readDropConfig, readRaiseConfig, readReorderConfig } from '../../../container-config.js';
import type { NodeId } from '../../../index.js';
import { accessibleName, reconcileChildOrder } from '../../../index.js';
import { declaresNoStrategy } from '../../../store/options.js';
import { buryArmed, clickRaiseHandler } from '../../affordance-hit.js';
import { useDropIntentTarget } from '../../dnd/useDropIntentTarget.js';
import { bindGripDisplay, useReorderSources } from '../../dnd/useReorderSources.js';
import { useFocusBinding, usePaneFocusScope } from '../../focus/FocusProvider.js';
import { useFlowGeometry } from '../../focus/useFlowGeometry.js';
import { useGeometryRegistry } from '../../focus/useGeometrySource.js';
import { useChildren, useFocusedNode, useNodeSelector } from '../../hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from '../../LayoutContext.js';
import { MeasuredContent } from '../../measure.js';
import {
  type ChildEntry,
  ChildRegistryContext,
  ParentScope,
  useParentId,
} from '../../ParentContext.js';
import { useStore } from '../../Provider.js';
import { useElementBinding } from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { useForceRerenderOnLockChange } from '../reconcile.js';
import { AbsoluteWrapper } from './AbsoluteWrapper.js';
import type { PresetShellProps } from './types.js';

/** The scope a container preset placing nothing publishes to its children. */
export const NO_LAYOUT: LayoutInfo = { placements: new Map(), unplaced: [], settleMs: 0 };

/** The pane an armed seam would bury, published by the preset that owns
 *  the affordance layer and read by that pane's own shell. Internal — a preset's
 *  children render their own wrappers, so a prop cannot reach them. */
export const BuryArmContext = createContext<NodeId | null>(null);

export function compose(...parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** Wrapper div + ChildRegistry host + ParentContext + sibling-order reconciliation. */
export function PresetShell({
  kind,
  id,
  registry,
  initialParentId,
  children,
  className,
  style,
  title,
  testId,
  sort,
  innerRef,
  grip,
  acceptsDrops,
  drop,
  measure,
  buryArmedId,
  preview,
  provide,
  frame,
  flowView,
  geometryOwner,
}: PresetShellProps) {
  // We need a single ref on the wrapper div that serves both layout
  // measurement (innerRef, when provided) and drop-target registration.
  // The hook is always called to keep hook order stable; the `enabled` flag
  // gates the underlying registerDropTarget call.
  const ownRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = innerRef ?? ownRef;
  const store = useStore();
  const ownContainer = useNodeSelector(id, (node) => node.container);
  const ownChildren = useChildren(id);
  const ownAxis = (ownContainer?.config as { axis?: 'x' | 'y' } | undefined)?.axis;
  const dropCfg = readDropConfig(ownContainer?.config);
  const geometryRegistry = useGeometryRegistry();
  const userArranged =
    readReorderConfig(ownContainer?.config) !== undefined ||
    readRaiseConfig(ownContainer?.config) !== undefined;
  const allowsSiblingReorder =
    sort === preserveStoreOrder ||
    (sort === undefined &&
      (userArranged || !ownChildren.some((child) => hasJSXOwner(store, child))));
  const isFlowContainer = ownContainer !== undefined && !drop?.hostsLayout;
  const isContainer = ownContainer !== undefined;
  const bindSiblingReorder = useMemo(
    () =>
      isContainer && geometryRegistry
        ? (element: Element) =>
            geometryRegistry.registerSiblingReorder(id, allowsSiblingReorder, element)
        : null,
    [id, isContainer, allowsSiblingReorder, geometryRegistry],
  );
  useElementBinding(wrapperRef, bindSiblingReorder);
  useDropIntentTarget(id, wrapperRef, {
    enabled: acceptsDrops === true && ownContainer !== undefined,
    ...((drop?.hostsLayout || declaresNoStrategy(ownContainer)) &&
    (ownAxis === 'x' || ownAxis === 'y')
      ? { axis: ownAxis }
      : {}),
    ...(drop?.hostsLayout && ownContainer?.strategyId
      ? { strategyId: ownContainer.strategyId }
      : {}),
    isFlow: !drop?.hostsLayout,
    flowOrder: provide?.flowOrder,
    stackOnDrop: drop?.stackOnDrop ?? dropCfg.stack === true,
    splitOnDrop: drop?.splitOnDrop ?? dropCfg.split === true,
    splitPreview: drop?.splitPreview,
    ...(drop?.dropIntent ? { dropIntent: drop.dropIntent } : {}),
    ...(drop?.cellAt && (dropCfg.cell === true || dropCfg.cell === 'displace')
      ? {
          cellAt: drop.cellAt,
          requireCell: dropCfg.fit === 'refuse' && 'all',
        }
      : {}),
    ...(drop?.acceptPolicy ? { acceptPolicy: drop.acceptPolicy } : {}),
    ...(drop?.scrollRef !== undefined ? { scrollRef: drop.scrollRef } : {}),
    sticky: drop?.sticky,
    readBaseLayout: drop?.readBaseLayout,
    ...(drop?.edgeScroll ? { edgeScroll: drop.edgeScroll } : {}),
  });
  // Start this render's order observations; memoized children keep their entries.
  registry.reset();

  // The plain path lets the browser place its children.
  const parentLayout = useLayoutContext();
  useFlowGeometry(
    id,
    wrapperRef,
    ownContainer !== undefined && !drop?.hostsLayout,
    flowView,
    parentLayout.mode === 'placed',
    geometryOwner,
  );

  // Same roving tab stop `<Container>` gives the children it renders: without
  // it a preset pane cannot take the caret, so nothing can navigate away from
  // one either. Only a node declaring `focus` is a candidate.
  const focusBinding = useFocusBinding();
  usePaneFocusScope(wrapperRef, focusBinding);
  const focusedId = useFocusedNode()?.id ?? null;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  const focusable = store.published.getNode(id)?.focus !== undefined;

  // Subscribe to the resolved label even when none of the shell's layout or
  // lifecycle inputs changed with it.
  const name = useNodeSelector(id, (node) =>
    node.focus === undefined ? undefined : accessibleName(store.published, id),
  );

  // A pending sibling-order reconciliation that skipped for lock.arrange
  // needs a re-render on unlock to re-run the effect below.
  useForceRerenderOnLockChange(store, id);

  // If a parent container's strategy assigned this node a rect, wrap our
  // DOM in an absolute-positioned box so we render at the right place.
  // `hidden`, not "not visible": a node is `mounted` until its first layout
  // effect shows it, and hiding it for that commit would measure it at zero.
  const lifecycleMachine = useNodeSelector(id, (n) => n.lifecycle);
  const lifecycle = lifecycleMachine?.state;
  const wasRegistered = useRef(false);
  useLayoutEffect(() => {
    if (lifecycle !== undefined || store.truth.getNode(id)) wasRegistered.current = true;
  }, [id, lifecycle, store]);
  const removed = wasRegistered.current && lifecycle === undefined && !store.truth.getNode(id);
  const armedByParent = useContext(BuryArmContext);
  const publishedParentId = useNodeSelector(id, (node) => node.membership?.parentId ?? null);
  const contextParent = useParentId();
  // Before insertion the declared parent decides the initial DOM shape. Once
  // registered, the store can move the preset independently of its JSX.
  const node = publishedParentId === undefined ? store.truth.getNode(id) : undefined;
  const parentId =
    publishedParentId === undefined
      ? node
        ? node.membership?.parentId
        : (initialParentId ?? contextParent ?? undefined)
      : (publishedParentId ?? undefined);
  const layoutParent = parentLayout.containerId ?? contextParent;
  // An enclosing layout may belong to an ancestor (for example inside custom chrome).
  const ownsPlacement = layoutParent == null || layoutParent === parentId;
  const selfRect = ownsPlacement ? parentLayout.placements.get(id) : undefined;
  const withheld = ownsPlacement && parentLayout.unplaced.includes(id);
  const declaredParent = initialParentId ?? contextParent;
  // The store moved this pane out of the layout its JSX still sits in. A scope
  // belonging to some other ancestor says nothing about where the pane is.
  const movedAway =
    !ownsPlacement && layoutParent === declaredParent && parentLayout.mode === 'placed';
  const isPreviewSource = ownsPlacement && parentLayout.previewSourceId === id;
  const observesContent = ownsPlacement ? measure?.observe : undefined;
  const parentHostsChildren = useNodeSelector(
    parentId ?? id,
    (parent) => parent.container !== undefined,
  );
  const waitingForParent =
    parentId !== undefined && lifecycle === undefined && !node && parentHostsChildren === false;
  const hidden = waitingForParent || removed || lifecycle === 'hidden' || lifecycle === 'destroyed';
  const reorderSource = useReorderSources(parentId)(id);
  const holdRef = grip ? grip.ref : reorderSource.ref;
  const claimsTouch = grip?.draggable === false && !grip['data-windease-touch-scroll'];
  const bindWrapper = useCallback(
    (element: HTMLDivElement | null) => {
      wrapperRef.current = element;
      if (!element) return;
      const unbind = holdRef?.(element);
      const unbindRegistry = registry.bind(element);
      const unbindDisplay = claimsTouch ? bindGripDisplay(element) : undefined;
      return () => {
        unbindDisplay?.();
        unbindRegistry();
        unbind?.();
        wrapperRef.current = null;
      };
    },
    [claimsTouch, holdRef, registry, wrapperRef],
  );
  const onClick = clickRaiseHandler(store, parentId, id);

  // After children render and self-report, reconcile sibling order.
  const appliedSort = useRef<{
    store: typeof store;
    parentId: NodeId;
    sort: ChildSort;
    children: ChildEntry[];
    membershipPins: ReadonlyMap<NodeId, number | null>;
  } | null>(null);
  useLayoutEffect(() => {
    const view = store.truth.getContainerView(id);
    if (!view) {
      appliedSort.current = null;
      return;
    }
    // Drop reported entries that aren't children of THIS parent: a preset can
    // override parentId to point elsewhere and still report to the nearest
    // ChildRegistry by context. Core drops them too; doing it here keeps the
    // observed list honest about what JSX actually nested.
    const currentSet = new Set(view.childOrder);
    const observed = registry
      .snapshot()
      .filter((e) => currentSet.has(e.id))
      .map((e) => ({ id: e.id, order: e.order }));
    // An unchanged sort declaration leaves store-side depth changes intact.
    // A pending declaration is retried after an arrange lock is removed.
    if (sort) {
      const prior = appliedSort.current;
      const membershipPins = new Map(
        view.childOrder.map((child) => [child, store.truth.getPinnedIndex(child)]),
      );
      if (
        prior?.store === store &&
        prior.parentId === id &&
        prior.sort === sort &&
        prior.children.length === observed.length &&
        prior.membershipPins.size === membershipPins.size &&
        [...membershipPins].every(([child, pin]) => prior.membershipPins.get(child) === pin) &&
        prior.children.every(
          (child, i) => child.id === observed[i]?.id && Object.is(child.order, observed[i]?.order),
        )
      )
        return;
      if (!store.truth.isLocked(id, 'arrange')) {
        appliedSort.current = { store, parentId: id, sort, children: observed, membershipPins };
      }
    } else appliedSort.current = null;
    // A container whose children the user reorders or raises owns their
    // arrangement, so declared JSX order would revert it on the next render.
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

  // Hidden, withheld or moved away: kept mounted, not displayed, and out of the DOM
  // harvests that find panes by `data-node`.
  const concealed = hidden || withheld || movedAway;
  const measureUnplaced = withheld && !hidden && observesContent !== undefined;
  // A root is never placed, and a pane CSS arranges never gains a rect, so
  // only a pane its parent places keeps a placement box on every render.
  // Keep the measurement and placement wrappers attached to their JSX scope
  // while a store move temporarily places this pane under another parent.
  const boxed =
    (parentId !== undefined || declaredParent != null) &&
    (selfRect !== undefined ||
      ((ownsPlacement || layoutParent === declaredParent) &&
        (parentLayout.mode === 'placed' || parentLayout.preserveChildBoxes)));
  const order = ownsPlacement ? parentLayout.flowOrder?.get(id) : undefined;
  const depth = ownsPlacement ? parentLayout.flowDepth?.get(id) : undefined;
  // A display:contents wrapper has no box for CSS to order. Set order on
  // the fitted frame when it owns the box, and on the pane shell otherwise.
  const frameOwnsBox = frame && frame.style.display !== 'contents';
  const flowStyle = (base: CSSProperties | undefined): CSSProperties | undefined =>
    order === undefined && depth === undefined
      ? base
      : {
          ...base,
          order: order ?? base?.order,
          ...(depth === undefined
            ? {}
            : {
                position: base?.position ?? 'relative',
                zIndex: base?.zIndex ?? style?.zIndex ?? depth,
              }),
        };
  const orderedStyle = frameOwnsBox ? style : flowStyle(style);
  const shellStyle = concealed && !boxed ? { ...orderedStyle, display: 'none' } : orderedStyle;
  const gripStyle = claimsTouch ? { ...shellStyle, touchAction: 'none' as const } : shellStyle;
  const frameStyle = frameOwnsBox ? flowStyle(frame.style) : frame?.style;

  const inner = (
    <ChildRegistryContext.Provider value={registry}>
      <ParentScope parentId={id}>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: click raises the pane; focus raising is a separate keyboard route. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the pane listens to click for stacking, not button activation. */}
        {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label is set only alongside role="group", under the same condition; the rule cannot see through the conditional. */}
        <div
          {...reorderSource}
          data-windease-drag-handle={grip?.['data-windease-drag-handle']}
          data-windease-touch-scroll={(grip ?? reorderSource)['data-windease-touch-scroll']}
          draggable={grip ? grip.draggable : reorderSource.draggable}
          onDragStart={grip ? grip.onDragStart : reorderSource.onDragStart}
          onPointerDown={
            grip
              ? (event) => {
                  const target = event.target;
                  const ElementType = event.currentTarget.ownerDocument.defaultView?.Element;
                  if (
                    ElementType &&
                    target instanceof ElementType &&
                    target.closest('[data-affordance], [data-affordance-hit]')
                  )
                    return;
                  grip.onPointerDown(event);
                }
              : reorderSource.onPointerDown
          }
          onClick={onClick}
          ref={bindWrapper}
          className={compose(wrapperClass, className)}
          style={
            grip
              ? gripStyle
              : reorderSource.style
                ? { ...shellStyle, ...reorderSource.style }
                : shellStyle
          }
          data-testid={testId}
          data-node={concealed ? undefined : id}
          data-node-container={id}
          data-node-container-root=""
          data-preview={preview?.active ? 'true' : undefined}
          data-split-preview={preview?.split ? 'true' : undefined}
          data-windease-measured={isFlowContainer && measure && observesContent ? '' : undefined}
          {...buryArmed(armedByParent === id)}
          tabIndex={focusable ? (rovingId === id ? 0 : -1) : undefined}
          role={focusable ? 'group' : undefined}
          aria-label={name}
        >
          {measure ? (
            <MeasuredContent
              id={id}
              lifecycle={lifecycleMachine}
              widthByContent={measure.widthByContent}
              heightByContent={measure.heightByContent}
              observe={observesContent}
              includeChrome
              inheritLayout={isFlowContainer}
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
      data-view-frame={frameOwnsBox ? id : undefined}
      style={concealed && !measureUnplaced ? { ...frameStyle, display: 'none' } : frameStyle}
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
      hidden={concealed && !measureUnplaced}
      measureUnplaced={measureUnplaced ? (measure?.widthByContent ? 'width' : 'height') : undefined}
    >
      {shell}
    </AbsoluteWrapper>
  );
}
