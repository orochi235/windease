import { childSlotProjection } from '../child-slot-projection.js';
import type { CollapseDrag } from '../collapse.js';
import { type HeadlessPreviewRoot, tryHandPreview } from '../dnd/hand-preview.js';
import type { DropTrial, DropTrials } from '../drag-engine/accept/outcomes.js';
import { arrangementOf } from '../focus/arrangement.js';
import { mapChannelRects } from '../layout/channel-rects.js';
import { PACK_EPSILON } from '../layout/pack.js';
import { stuckRect } from '../layout/sticky.js';
import { copyStickyTracks } from '../layout/sticky-track.js';
import {
  type LayoutContext,
  layoutInput,
  layoutRow,
  measuredPreviewSize,
  runStrategyWithOptions,
} from '../layout-node-adapter.js';
import type {
  Affordance,
  HostPreview,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Overflow,
  PlacedRect,
  RectChannelKeys,
  Size,
  StickyInset,
  VisibleRect,
} from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import { strategyOptions } from '../same-config.js';
import type { LayoutPoint } from '../space.js';
import { wrapperMeasurements } from '../split-fit.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import { captureTrialInputs, readTrialSize, trialInputsCurrent } from '../store/trial.js';
import type { StoreView } from '../store/view.js';
import { strategyStateFor } from '../strategy-state.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';

/** What a container is laid out with, besides the tree. */
export interface OutcomeLayoutInputs {
  readonly viewport: Size;
  readonly visible?: VisibleRect;
  readonly onStickyWrapper?: () => void;
  readonly registry: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
  readonly root?: HeadlessPreviewRoot;
  readonly rendererContext?: LayoutContext;
  readonly natural?: ReadonlyMap<string, Size>;
  /** The host's filter over its own children. */
  readonly includeChild?: (node: Node) => boolean;
  /** The drag in flight, for the collapse policy. */
  readonly drag?: CollapseDrag;
  readonly pointer?: LayoutPoint;
  /** The sample's cursor, handed on only while the dragged child is laid out here. */
  readonly preview?: Pick<HostPreview, 'insertId' | 'cursor'>;
}

function previewStrategyFor(
  id: NodeId,
  strategyId: string,
  { root, registry }: OutcomeLayoutInputs,
  created = false,
) {
  if (root?.id === id && root.strategyId === strategyId) return root.strategy;
  return (
    registry.get(strategyId) ??
    (created && root?.strategyId === strategyId ? root.strategy : undefined)
  );
}

/** Lay out `parentId` as `tree` holds it: the post-drop layout when `tree` is a trial's outcome. */
export function layoutOutcome(
  tree: StoreView,
  parentId: NodeId,
  inputs: OutcomeLayoutInputs,
  inspect?: (items: readonly LayoutItem[], result: LayoutResult<NodeId, unknown>) => void,
  created = false,
): LayoutResult<NodeId, unknown> {
  const { viewport, registry, natural, includeChild, drag, pointer, preview } = inputs;
  const container = tree.getNode(parentId)?.container;
  const strategy = container && previewStrategyFor(parentId, container.strategyId, inputs, created);
  if (!container || !strategy) {
    trace(
      'layout',
      `outcome: ${parentId} not laid out, ${container ? `no strategy ${container.strategyId}` : 'no container'}`,
    );
    return { placements: new Map(), affordances: [] };
  }
  const options = strategyOptions(container.config);
  const ctx = {
    ...inputs.rendererContext,
    natural,
    includeChild,
    drag,
    pointer,
    registry,
    strategy,
    options,
  };
  const { items } = layoutRow(tree, parentId, ctx);
  const localPreview = preview && items.some(({ id }) => id === preview.insertId);
  const result = runStrategyWithOptions(
    tree,
    parentId,
    viewport,
    strategy,
    strategyStateFor(container, strategy, items, options),
    options,
    ctx,
    localPreview ? preview : undefined,
  );
  inspect?.(items, result);
  if (!localPreview && result.isPreview !== undefined) {
    const { isPreview: _, ...layout } = result;
    return layout;
  }
  return result;
}

/**
 * `outcome`, when `parentId` can lay its preview out from it: on the drop's
 * destination side, `parentId` is the target, the hovered container, or one
 * between. Undefined, so `parentId` lays out as it is, for an outcome the
 * store has moved past, one that dissolves `parentId`, and a drop that
 * creates a container with no strategy in `registry` to lay it out with.
 */
export function usableOutcomeFor(
  store: Store,
  parentId: NodeId,
  registry: ReadonlyMap<string, unknown>,
  outcome: PreviewOutcome,
  root?: HeadlessPreviewRoot,
): PreviewOutcome | undefined {
  const { targetId, hoveredId, reader, version } = outcome;
  if (version !== coreOf(store).version) {
    trace('layout', `preview: ${parentId} unchanged, outcome of version ${version} is stale`);
    return undefined;
  }
  if (!reader.getNode(parentId)?.container) {
    trace('layout', `preview: ${parentId} unchanged, the drop dissolves it`);
    return undefined;
  }
  if (parentId !== targetId && parentId !== hoveredId) {
    // Root first, ending at the target.
    const path = reader.getAncestors(targetId);
    const top = path.findIndex((node) => node.id === hoveredId);
    if (top < 0 || !path.slice(top + 1).some((node) => node.id === parentId)) return undefined;
  }
  for (const id of outcome.touched) {
    const strategyId = reader.getNode(id)?.container?.strategyId;
    if (
      strategyId === undefined ||
      store.truth.getNode(id) ||
      registry.has(strategyId) ||
      root?.strategyId === strategyId
    )
      continue;
    trace('layout', `preview: ${parentId} unchanged, new ${id} has no strategy ${strategyId}`);
    return undefined;
  }
  return outcome;
}

/** A preview laid out: the trial it shows, and the layout that trial leaves `parentId`. */
export interface PreviewRun {
  readonly outcome: PreviewOutcome;
  readonly result: LayoutResult<NodeId, unknown>;
}

/**
 * Lay out `preview` for `parentId` from the trial of its drop: the drag's, or
 * for a preview set by hand, which carries none, one run here through
 * `trials`. Undefined when no usable trial can be laid out whole; the caller
 * then lays out the tree as it is, handing the strategy no preview.
 */
export function runPreview(
  store: Store,
  parentId: NodeId,
  preview: HostPreview,
  inputs: OutcomeLayoutInputs,
  trials: () => DropTrials,
  liveInputsKey?: object,
  onHandTrial?: (trial: DropTrial) => void,
  onAttempt?: (outcome: PreviewOutcome) => void,
  onPreflight?: (stillCurrent: () => boolean) => void,
): PreviewRun | undefined {
  const { registry } = inputs;
  const supplied = preview.outcome;
  const trial = supplied
    ? supplied.refresh
      ? supplied.refresh()
      : supplied
    : tryHandPreview(
        store,
        parentId,
        preview,
        registry,
        trials(),
        onHandTrial,
        onPreflight,
        inputs.root,
      );
  const outcome = trial && usableOutcomeFor(store, parentId, registry, trial, inputs.root);
  if (!outcome) return undefined;
  onAttempt?.(outcome);
  trace(
    'layout',
    `preview: ${parentId} from the outcome of ${preview.insertId} → ${outcome.targetId}`,
  );
  const result = previewLayout(store, outcome, {
    ...inputs,
    ...(liveInputsKey ? { liveInputsKey } : {}),
    sourceId: preview.insertId as NodeId,
    parentId,
    preview: { insertId: preview.insertId, cursor: preview.cursor },
  });
  return result && { outcome, result };
}

/** What {@link previewLayout} lays out: `parentId` as the drop of `sourceId` leaves it. */
export interface PreviewPlacementInputs extends OutcomeLayoutInputs {
  readonly sourceId: NodeId;
  readonly liveInputsKey?: object;
  readonly parentId: NodeId;
}

/**
 * How `parentId`'s host sees the tree a drop's trial left: the element it draws
 * each node in, and its own child filter asked about that element. Everything
 * that reads the previewed row goes through this, so all of it reads the panes drawn.
 */
export function createPreviewProjection(
  store: Store,
  trial: Pick<PreviewOutcome, 'reader' | 'touched'>,
  {
    sourceId,
    parentId,
    includeChild,
  }: Pick<PreviewPlacementInputs, 'sourceId' | 'parentId' | 'includeChild'>,
) {
  const tree = trial.reader;
  const created = (id: NodeId) => trial.touched.has(id) && !store.truth.getNode(id);
  const { drawnAs, filterRecord } = childSlotProjection(
    store.published,
    tree,
    parentId,
    sourceId,
    created,
  );
  const filter = includeChild && ((child: Node) => includeChild(filterRecord(child)));
  return { created, drawnAs, includeChild: filter };
}

/**
 * A drop's trial laid out for `parentId`'s host, keyed by the elements it
 * already renders. A wrapper the drop creates has no element, so its children
 * are placed in its rect, in `parentId`'s coordinates, and whatever else names
 * it is dropped. A survivor still renders inside the group the drop
 * dissolves, so it goes by the group's id. `sourceId`, the dragged node, keeps
 * its own id: the host renders it wherever it lands. Undefined when a split's
 * new group cannot place every pane, which the preview would silently drop.
 */
export function previewLayout(
  store: Store,
  trial: Pick<PreviewOutcome, 'reader' | 'touched'>,
  inputs: PreviewPlacementInputs,
): LayoutResult<NodeId, unknown> | undefined {
  const { sourceId, parentId, natural } = inputs;
  const tree = trial.reader;
  const { created, drawnAs, includeChild } = createPreviewProjection(store, trial, inputs);
  let seeded: Map<string, Size> | undefined;
  const borrow = wrapperMeasurements(
    store.truth,
    tree,
    sourceId,
    created,
    (child) => measuredPreviewSize(tree, child, undefined, natural),
    (parent) =>
      parent?.container && previewStrategyFor(parent.id, parent.container.strategyId, inputs),
  );
  for (const id of trial.touched) {
    if (!created(id) || natural?.has(id)) continue;
    const wrapper = tree.getNode(id);
    const size = wrapper && borrow(wrapper);
    if (!size) continue;
    seeded ??= new Map(natural);
    seeded.set(id, size);
  }
  const measured = seeded ?? natural;
  const arrangement = (id: NodeId) => {
    const node = tree.getNode(id);
    const container = node?.container;
    return (
      node &&
      container &&
      arrangementOf(
        tree,
        node,
        container.config,
        previewStrategyFor(id, container.strategyId, inputs, created(id)),
      )?.arranges
    );
  };
  const isRowWrapper = (id: NodeId) => created(id) && arrangement(id) === 'row';
  let dropsChild = false;
  const inspectPlacements =
    (id: NodeId, rowWrapper: boolean) =>
    (items: readonly LayoutItem[], layout: LayoutResult<NodeId, unknown>) => {
      if (layout.placements.size >= items.length) return;
      if (
        rowWrapper ||
        (arrangement(id) !== 'stack' &&
          items.some(
            (item) => !layout.placements.has(item.id as NodeId) && isRowWrapper(item.id as NodeId),
          ))
      )
        dropsChild = true;
    };
  const result = layoutOutcome(
    tree,
    parentId,
    {
      ...inputs,
      ...(measured ? { natural: measured } : {}),
      ...(includeChild ? { includeChild } : {}),
    },
    inspectPlacements(parentId, false),
  );
  if (result.isPreview === false) return undefined;
  if (dropsChild) return undefined;
  const placements = new Map<NodeId, PlacedRect>();
  const channels = new Map<NodeId, Record<string, number>>();
  const channelRects = new Map<string, RectChannelKeys>();
  const frames = [result];
  const projectIds = (id: NodeId, add: (id: NodeId) => void, placedOnly = false): void => {
    const drawn = drawnAs(id);
    if (drawn !== undefined) {
      if (!placedOnly || placements.has(drawn)) add(drawn);
    } else if (created(id)) {
      for (const child of tree.getChildren(id)) {
        if (tree.stateOf(child.lifecycle) === 'visible') projectIds(child.id, add, placedOnly);
      }
    }
  };
  const declareChannelRects = (layout: LayoutResult<NodeId, unknown>) => {
    if (!layout.channels?.size) return;
    for (const def of layout.channelRects ?? []) {
      const key = JSON.stringify([def.x, def.y, def.w, def.h]);
      const enclosing = def.enclosing;
      if (typeof enclosing !== 'object') {
        channelRects.set(key, def);
        continue;
      }
      const previous = channelRects.get(key)?.enclosing;
      const prior = typeof previous === 'object' ? previous.owners : undefined;
      if (!enclosing.owners && !prior) {
        channelRects.set(key, def);
        continue;
      }
      const owners = new Map(prior);
      for (const [id, owner] of enclosing.owners ?? []) {
        let paintedOwner: NodeId | undefined;
        projectIds(
          owner as NodeId,
          (drawn) => {
            paintedOwner ??= drawn;
          },
          true,
        );
        if (paintedOwner === undefined) continue;
        const target = paintedOwner;
        projectIds(id as NodeId, (drawn) => {
          if (channels.has(drawn)) owners.set(drawn, target);
        });
      }
      channelRects.set(key, { ...def, enclosing: { ...enclosing, owners } });
    }
  };
  const sticky = new Map<NodeId, StickyInset>();
  // Metadata can describe a visible tab whose body the strategy does not place.
  const projectUnplaced = (layout: LayoutResult<NodeId, unknown>, transform: SlotTransform) => {
    let pending: Map<NodeId, Record<string, number>> | undefined;
    for (const [id, values] of layout.channels ?? []) {
      if (layout.placements.has(id)) continue;
      const drawn = drawnAs(id);
      if (drawn !== undefined) {
        pending ??= new Map();
        pending.set(
          drawn,
          transform.turn
            ? { ...values, rotation: (transform.turn * 90 + (values.rotation ?? 0)) % 360 }
            : values,
        );
      }
    }
    if (pending) {
      const projected =
        transform === identitySlot
          ? pending
          : mapChannelRects({ ...layout, channels: pending }, (rect) =>
              projectRect(transform, rect),
            );
      for (const [id, values] of projected!) channels.set(id as NodeId, values);
    }
    for (const [id, value] of (layout === result ? layout.sticky : undefined) ?? []) {
      if (layout.placements.has(id)) continue;
      const drawn = drawnAs(id);
      if (drawn !== undefined) sticky.set(drawn, value);
    }
  };
  projectUnplaced(result, identitySlot);
  const overflow: Overflow = { w: 0, h: 0, ...result.overflow };
  // Only the layout of the container the source lands in has a verdict, placed or not.
  let isPreview: boolean | undefined = result.isPreview;
  /** Grow `overflow` to content whose edges are at these host coordinates. */
  const reach = (edges: { left: number; top: number; right: number; bottom: number }) => {
    const grow = (edge: keyof Overflow, excess: number) => {
      if (excess > Math.max(PACK_EPSILON, overflow[edge] ?? 0)) overflow[edge] = excess;
    };
    grow('w', edges.right - inputs.viewport.w);
    grow('h', edges.bottom - inputs.viewport.h);
    grow('left', -edges.left);
    grow('top', -edges.top);
  };
  let showsSplit = false;
  interface Frame {
    layout: LayoutResult<NodeId, unknown>;
    id: NodeId;
    rect: PlacedRect;
    transform: SlotTransform;
  }
  let wrapperPaint: Map<NodeId, PreviewPaint> | undefined;
  const visible = inputs.visible ?? { x: 0, y: 0, ...inputs.viewport };
  const place = (
    frame: Frame,
    ancestors: readonly Frame[] = [],
    shownShift?: LayoutPoint,
    parentViewport?: Size,
  ): PreviewPaint | undefined => {
    const { id, transform } = frame;
    const parent = ancestors.at(-1);
    const local = parentViewport
      ? stuckRect(frame.rect, frame.layout.sticky?.get(id), { x: 0, y: 0, ...parentViewport })
      : frame.rect;
    const rect = projectRect(transform, local);
    if (created(id)) {
      const rowWrapper = isRowWrapper(id);
      // The layout remains in the resting slot. Input coordinates belong to the displayed one.
      const inset = parent ? undefined : frame.layout.sticky?.get(id);
      if (inset) inputs.onStickyWrapper?.();
      const shown = parent ? undefined : stuckRect(rect, inset, visible);
      const shift =
        shown && shown !== rect ? { x: shown.x - rect.x, y: shown.y - rect.y } : shownShift;
      const turn = quarterTurns(frame.layout.channels?.get(id)?.rotation);
      const innerViewport = turn % 2 ? { w: local.h, h: local.w } : local;
      const innerTransform = slotTransform(transform, local, turn);
      const inner = layoutOutcome(
        tree,
        id,
        createdContainerInputs(inputs, innerViewport, innerTransform, shift, measured),
        inspectPlacements(id, rowWrapper),
        true,
      );
      frames.push(inner);
      projectUnplaced(inner, innerTransform);
      trace('layout', `preview: new wrapper ${id} places ${inner.placements.size}`);
      isPreview = inner.isPreview ?? isPreview;
      showsSplit ||= rowWrapper;
      if (inner.isPreview === false) dropsChild = true;
      if (inner.overflow) {
        const { w, h, left = 0, top = 0 } = inner.overflow;
        const edge = projectRect(innerTransform, {
          x: -left,
          y: -top,
          w: innerViewport.w + left + w,
          h: innerViewport.h + top + h,
        });
        const right = edge.x + edge.w;
        const bottom = edge.y + edge.h;
        // Only an overflow edge adds reach beyond that of the drawn children.
        reach({
          left: edge.x < rect.x ? edge.x : 0,
          top: edge.y < rect.y ? edge.y : 0,
          right: right > rect.x + rect.w ? right : 0,
          bottom: bottom > rect.y + rect.h ? bottom : 0,
        });
      }
      const children = new Map<NodeId, PreviewPaint>();
      let firstDepth: number | undefined;
      let spreads = false;
      for (const [child, r] of inner.placements) {
        const paint = place(
          { layout: inner, id: child, rect: r, transform: innerTransform },
          [...ancestors, frame],
          shift,
          innerViewport,
        )!;
        firstDepth ??= paint.z;
        spreads ||= paint.z !== firstDepth || paint.spreads;
        children.set(child, paint);
      }
      return { z: frame.rect.z, rect, children, spreads: spreads || overlappingChildren(children) };
    }
    const drawn = drawnAs(id)!;
    if (drawn !== id) trace('layout', `preview: survivor ${id} drawn as ${drawn}`);
    rect.z = ancestors[0]?.rect.z ?? rect.z;
    placements.set(drawn, rect);
    for (const owner of [...ancestors, frame]) {
      const values = owner.layout.channels?.get(owner.id);
      if (!values) continue;
      const projected = mapChannelRects(
        { ...owner.layout, channels: new Map([[owner.id, values]]) },
        (r) => {
          const frame = owner.transform;
          if (!frame.turn) return projectSlotChannel(r, owner.rect, frame, rect);
          const pane = projectRect(inverseSlot(frame), rect);
          return projectRect(frame, projectSlotChannel(r, owner.rect, identitySlot, pane));
        },
      )?.get(owner.id);
      channels.set(drawn, { ...channels.get(drawn), ...projected });
    }
    const painted = channels.get(drawn);
    if (painted && (transform.turn || painted.rotation !== undefined)) {
      const ownRotation = frame.layout.channels?.get(id)?.rotation ?? 0;
      painted.rotation = (transform.turn * 90 + ownRotation) % 360;
    } else if (transform.turn) {
      channels.set(drawn, { rotation: transform.turn * 90 });
    }
    const slot = ancestors[0] ?? frame;
    const inset = slot.layout.sticky?.get(slot.id);
    if (inset) sticky.set(drawn, insetWithinSlot(inset, slot.rect, rect));
    if (ancestors.length) {
      reach({ left: rect.x, top: rect.y, right: rect.x + rect.w, bottom: rect.y + rect.h });
      return { z: frame.rect.z, rect, spreads: false };
    }
  };
  let spreads = false;
  for (const [id, rect] of result.placements) {
    const paint = place({ layout: result, id, rect, transform: identitySlot });
    if (paint) {
      spreads ||= paint.spreads;
      wrapperPaint ??= new Map();
      wrapperPaint.set(id, paint);
    }
  }
  if (dropsChild || (showsSplit && !placements.has(sourceId))) return undefined;
  if (wrapperPaint && (spreads || hasOverlappingSlot(result.placements, wrapperPaint))) {
    for (const [id, { z }] of result.placements) {
      if (wrapperPaint.has(id)) continue;
      const drawn = drawnAs(id);
      const rect = drawn && placements.get(drawn);
      if (rect) wrapperPaint.set(id, { z, rect, spreads: false });
    }
    reservePreviewDepths(tree, parentId, wrapperPaint);
  }
  let live: Map<string, Affordance> | undefined;
  const affordances: Affordance[] = [];
  const drawHandleTarget = (id: string) =>
    result.placements.has(id as NodeId)
      ? drawnAs(id as NodeId)
      : created(id as NodeId)
        ? undefined
        : id;
  for (const candidate of result.affordances) {
    const handle = handleAsDrawn(candidate, drawHandleTarget);
    if (!handle) continue;
    live ??= livePreviewHandles(store, inputs);
    if (sameHandleTargets(handle, live.get(handle.id))) affordances.push(handle);
  }
  let unplaced: Set<NodeId> | undefined;
  let withheld: Set<NodeId> | undefined;
  let pageMembers: Set<NodeId> | undefined;
  let unplacedMeasureWidths: Map<NodeId, number> | undefined;
  for (const frame of frames) {
    if (frame.unplaced) {
      unplaced ??= new Set();
      const ids = unplaced;
      for (const id of frame.unplaced) projectIds(id, (drawn) => ids.add(drawn));
    }
    if (frame.withheld) {
      withheld ??= new Set();
      const ids = withheld;
      for (const id of frame.withheld) projectIds(id, (drawn) => ids.add(drawn));
    }
    if (frame.pageMembers) {
      pageMembers ??= new Set();
      const ids = pageMembers;
      for (const id of frame.pageMembers) {
        const drawn = drawnAs(id);
        if (drawn !== undefined) ids.add(drawn);
        else projectIds(id, (pane) => ids.add(pane), true);
      }
    }
    if (frame.unplacedMeasureWidths) {
      unplacedMeasureWidths ??= new Map();
      const widths = unplacedMeasureWidths;
      for (const [id, width] of frame.unplacedMeasureWidths) {
        const drawn = drawnAs(id);
        if (drawn !== undefined) widths.set(drawn, width);
      }
    }
    declareChannelRects(frame);
  }
  // The root's grid defines the tracks. Nested frames have their own grids.
  const gridCells = result.gridFlow && new Map<NodeId, { col: number; row: number }>();
  if (gridCells && result.gridFlow) {
    for (const [id, cell] of result.gridFlow.cells) {
      const drawn = drawnAs(id);
      if (drawn !== undefined) gridCells.set(drawn, cell);
    }
  }
  // Every result field must be accounted for when leaving the trial's ID space.
  const projected = {
    placements,
    affordances,
    ...(unplaced ? { unplaced: [...unplaced] } : {}),
    ...(withheld ? { withheld } : {}),
    ...(pageMembers ? { pageMembers } : {}),
    ...(gridCells && result.gridFlow ? { gridFlow: { ...result.gridFlow, cells: gridCells } } : {}),
    ...(unplacedMeasureWidths ? { unplacedMeasureWidths } : {}),
    ...(isPreview !== undefined ? { isPreview } : {}),
    ...(channels.size ? { channels } : {}),
    ...(channels.size && channelRects.size ? { channelRects: [...channelRects.values()] } : {}),
    ...(sticky.size ? { sticky } : {}),
    ...(result.overflow || overflow.w || overflow.h || overflow.left || overflow.top
      ? { overflow }
      : {}),
  };
  return projected satisfies LayoutResult<NodeId> &
    Record<Exclude<keyof LayoutResult, keyof typeof projected>, never>;
}

interface PreviewPaint {
  z: number;
  rect: PlacedRect;
  spreads: boolean;
  children?: Map<NodeId, PreviewPaint>;
}

function overlaps(a: PlacedRect, b: PlacedRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Called when a wrapper's children would all draw at one depth. */
function overlappingChildren(children: ReadonlyMap<NodeId, PreviewPaint>): boolean {
  for (const [id, { rect }] of children) {
    for (const [other, sibling] of children) {
      if (id === other) break;
      if (overlaps(rect, sibling.rect)) return true;
    }
  }
  return false;
}

/** Flattened children can be drawn out of DOM order, so overlapping tied slots need depths. */
function hasOverlappingSlot(
  placements: ReadonlyMap<NodeId, PlacedRect>,
  wrappers: ReadonlyMap<NodeId, PreviewPaint>,
): boolean {
  for (const [id, { z, rect }] of wrappers)
    for (const [other, r] of placements)
      if (id !== other && z === r.z && overlaps(rect, r)) return true;
  return false;
}

/** Each wrapper occupies a range inside its outer stacking order. Inner depth gaps
 * do not consume outer z values, and equal depths keep the tree's child order. Tied panes
 * share a depth unless their wrapper `spreads`. */
function reservePreviewDepths(
  tree: StoreView,
  parentId: NodeId,
  paint: ReadonlyMap<NodeId, PreviewPaint>,
  base?: number,
  spreads = false,
): number {
  const ordered = tree
    .getChildren(parentId)
    .flatMap(({ id }) => {
      const slot = paint.get(id);
      return slot ? [{ id, slot }] : [];
    })
    .sort((a, b) => a.slot.z - b.slot.z);
  let offset = 0;
  let level = 0;
  let previous: PreviewPaint | undefined;
  for (const { id, slot } of ordered) {
    if (previous) {
      if (slot.z !== previous.z) level++;
      else if (spreads || previous.children || slot.children) offset++;
    }
    previous = slot;
    const z = (base === undefined ? slot.z : base + level) + offset;
    if (slot.children) offset += reservePreviewDepths(tree, id, slot.children, z, slot.spreads);
    else slot.rect.z = z;
  }
  return level + offset;
}

type LiveHandles = ReturnType<typeof readLiveHandles>;
const liveHandlesCache = new WeakMap<
  object,
  {
    store: Store;
    parentId: NodeId;
    version: number;
    locksSuspended: number;
    options: OutcomeLayoutInputs;
    handles: LiveHandles;
  }
>();

function readLiveHandles(store: Store, inputs: PreviewPlacementInputs) {
  return captureTrialInputs(store, () => {
    const { parentId, viewport, registry, natural, includeChild, drag, pointer } = inputs;
    const byId = new Map<string, Affordance>();
    const tree = store.truth;
    const parent = tree.getNode(parentId);
    const container = parent?.container;
    const strategy = container && previewStrategyFor(parentId, container.strategyId, inputs);
    if (
      !container ||
      !strategy ||
      parent.hints?.render === 'flow' ||
      tree.isLocked(parentId, 'arrange')
    )
      return byId;
    const options = strategyOptions(container.config);
    const ctx = {
      ...inputs.rendererContext,
      natural,
      includeChild,
      drag,
      pointer,
      registry,
      strategy,
      options,
    };
    const row = layoutRow(tree, parentId, ctx, {
      readNatural: (read) => readTrialSize(store, read),
    });
    const root = inputs.root;
    const state =
      root?.id === parentId && root.strategyId === container.strategyId
        ? root.inputs.state
        : containerStateFor(tree, parentId, strategy, { items: row.items, options });
    for (const handle of strategy.layout(
      layoutInput(row, ctx, { container: viewport, options, state }),
    ).affordances) {
      // Dispatch takes the first affordance with this ID.
      if (!byId.has(handle.id)) byId.set(handle.id, handle);
    }
    return byId;
  });
}

function livePreviewHandles(store: Store, inputs: PreviewPlacementInputs): Map<string, Affordance> {
  const { parentId, viewport, registry, natural, drag, pointer, includeChild, liveInputsKey } =
    inputs;
  // A callback filter or a caller-owned measurement map may change without a store write.
  const key = includeChild ? undefined : (liveInputsKey ?? (natural ? undefined : inputs));
  const { version, locksSuspended } = coreOf(store);
  const cached = key && liveHandlesCache.get(key);
  if (
    cached?.store === store &&
    cached.parentId === parentId &&
    cached.version === version &&
    cached.locksSuspended === locksSuspended &&
    cached.options.registry === registry &&
    cached.options.root === inputs.root &&
    cached.options.rendererContext?.placementControls?.children ===
      inputs.rendererContext?.placementControls?.children &&
    cached.options.rendererContext?.placementControls?.parent ===
      inputs.rendererContext?.placementControls?.parent &&
    cached.options.viewport.w === viewport.w &&
    cached.options.viewport.h === viewport.h &&
    cached.options.drag === drag &&
    cached.options.pointer?.x === pointer?.x &&
    cached.options.pointer?.y === pointer?.y &&
    trialInputsCurrent(store, cached.handles.inputs)
  )
    return cached.handles.outcome;
  const handles = readLiveHandles(store, inputs);
  if (key)
    liveHandlesCache.set(key, {
      store,
      parentId,
      version,
      locksSuspended,
      options: {
        registry,
        ...(inputs.root ? { root: inputs.root } : {}),
        ...(inputs.rendererContext ? { rendererContext: inputs.rendererContext } : {}),
        viewport: { ...viewport },
        ...(drag ? { drag } : {}),
        ...(pointer ? { pointer: { ...pointer } } : {}),
      },
      handles,
    });
  return handles.outcome;
}

function sameHandleTargets(a: Affordance, b: Affordance | undefined): boolean {
  const sameIds = (left: readonly string[] | undefined, right: readonly string[] | undefined) =>
    left === right || (left?.length === right?.length && left?.every((id, i) => id === right?.[i]));
  return (
    b !== undefined &&
    a.kind === b.kind &&
    a.childId === b.childId &&
    sameIds(a.affects, b.affects) === true &&
    sameIds(a.resizeParticipants, b.resizeParticipants) === true &&
    a.bury?.atMin === b.bury?.atMin &&
    a.bury?.atMax === b.bury?.atMax &&
    a.reveal?.id === b.reveal?.id &&
    a.reveal?.direction === b.reveal?.direction
  );
}

/** The same inputs a new wrapper's host receives in its own layout box. */
interface SlotTransform {
  x: number;
  y: number;
  turn: number;
}

const identitySlot: SlotTransform = { x: 0, y: 0, turn: 0 };

function quarterTurns(rotation: number | undefined): number {
  return rotation && rotation % 90 === 0 ? (((rotation / 90) % 4) + 4) % 4 : 0;
}

/** The inner coordinate frame starts at the corner that rotates into its origin. */
function slotTransform(parent: SlotTransform, slot: PlacedRect, turn: number): SlotTransform {
  const x = slot.x + (turn === 1 || turn === 2 ? slot.w : 0);
  const y = slot.y + (turn >= 2 ? slot.h : 0);
  const origin = projectPoint(parent, x, y);
  return { ...origin, turn: (parent.turn + turn) % 4 };
}

function projectPoint(frame: SlotTransform, x: number, y: number): LayoutPoint {
  switch (frame.turn) {
    case 1:
      return { x: frame.x - y, y: frame.y + x };
    case 2:
      return { x: frame.x - x, y: frame.y - y };
    case 3:
      return { x: frame.x + y, y: frame.y - x };
    default:
      return { x: frame.x + x, y: frame.y + y };
  }
}

function inverseSlot(frame: SlotTransform): SlotTransform {
  const turn = (4 - frame.turn) % 4;
  return { ...projectPoint({ ...identitySlot, turn }, -frame.x, -frame.y), turn };
}

function projectRect<T extends { x: number; y: number; w: number; h: number }>(
  frame: SlotTransform,
  rect: T,
): T {
  switch (frame.turn) {
    case 1:
      return { ...rect, x: frame.x - rect.y - rect.h, y: frame.y + rect.x, w: rect.h, h: rect.w };
    case 2:
      return { ...rect, x: frame.x - rect.x - rect.w, y: frame.y - rect.y - rect.h };
    case 3:
      return { ...rect, x: frame.x + rect.y, y: frame.y - rect.x - rect.w, w: rect.h, h: rect.w };
    default:
      return { ...rect, x: frame.x + rect.x, y: frame.y + rect.y };
  }
}

function createdContainerInputs(
  { registry, root, drag, pointer, preview }: OutcomeLayoutInputs,
  { w, h }: Size,
  transform: SlotTransform,
  shift: LayoutPoint | undefined,
  natural: OutcomeLayoutInputs['natural'],
): OutcomeLayoutInputs {
  const local = inverseSlot(transform);
  const at = (point: LayoutPoint) =>
    projectPoint(local, point.x - (shift?.x ?? 0), point.y - (shift?.y ?? 0));
  const position = pointer && at(pointer);
  const inside = position && position.x >= 0 && position.y >= 0 && position.x < w && position.y < h;
  return {
    viewport: { w, h },
    registry,
    ...(root ? { root } : {}),
    ...(natural ? { natural } : {}),
    ...(drag ? { drag } : {}),
    ...(inside ? { pointer: position } : {}),
    ...(preview ? { preview: { insertId: preview.insertId, cursor: at(preview.cursor) } } : {}),
  };
}

function projectSlotChannel(
  channel: PlacedRect,
  slot: PlacedRect,
  offset: { x: number; y: number },
  pane: PlacedRect,
): PlacedRect {
  const projected = { ...channel, x: channel.x + offset.x, y: channel.y + offset.y };
  // A channel spanning the body follows its edges. Independent geometry,
  // including the tab band outside the body, keeps its local extent.
  if (
    channel.x + channel.w <= slot.x ||
    slot.x + slot.w <= channel.x ||
    channel.y + channel.h <= slot.y ||
    slot.y + slot.h <= channel.y
  )
    return projected;
  for (const [axis, extent] of [
    ['x', 'w'],
    ['y', 'h'],
  ] as const) {
    if (channel[axis] > slot[axis] || channel[axis] + channel[extent] < slot[axis] + slot[extent])
      continue;
    projected[axis] += pane[axis] - offset[axis] - slot[axis];
    projected[extent] += pane[extent] - slot[extent];
  }
  return projected;
}

function insetWithinSlot(inset: StickyInset, slot: PlacedRect, pane: PlacedRect): StickyInset {
  const projected = { ...inset };
  if (inset.x !== undefined) {
    projected.x = inset.x + (inset.trailingX ? slot.x + slot.w - pane.x - pane.w : pane.x - slot.x);
  }
  if (inset.y !== undefined) {
    projected.y = inset.y + (inset.trailingY ? slot.y + slot.h - pane.y - pane.h : pane.y - slot.y);
  }
  return copyStickyTracks(inset, projected);
}

/**
 * `a` naming each pane as the host draws it, or undefined when it names one
 * the host has no element for: a handle acts on the ids it names.
 */
function handleAsDrawn(
  a: Affordance,
  drawn: (id: string) => string | undefined,
): Affordance | undefined {
  const ids = (list: readonly string[] | undefined) => {
    if (!list) return undefined;
    let out: string[] | undefined;
    for (let i = 0; i < list.length; i++) {
      const id = list[i]!;
      const projected = drawn(id);
      if (projected === undefined) return null;
      if (projected !== id) out ??= list.slice(0, i);
      out?.push(projected);
    }
    return out ?? list;
  };
  const childId = a.childId === undefined ? undefined : drawn(a.childId);
  const affects = ids(a.affects);
  const participants = ids(a.resizeParticipants);
  const reveal = a.reveal && drawn(a.reveal.id);
  const atMin = a.bury?.atMin === undefined ? undefined : drawn(a.bury.atMin);
  const atMax = a.bury?.atMax === undefined ? undefined : drawn(a.bury.atMax);
  if (
    childId !== a.childId ||
    affects === null ||
    (a.reveal !== undefined && reveal === undefined) ||
    participants === null ||
    (a.bury?.atMin !== undefined && atMin === undefined) ||
    (a.bury?.atMax !== undefined && atMax === undefined)
  )
    return undefined;
  if (
    a.affects === affects &&
    a.resizeParticipants === participants &&
    reveal === a.reveal?.id &&
    atMin === a.bury?.atMin &&
    atMax === a.bury?.atMax
  )
    return a;
  // Copy descriptors so a seam's reach is still computed only when read.
  return Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(a),
      ...Object.getOwnPropertyDescriptors({
        ...(childId !== undefined ? { childId } : {}),
        ...(a.reveal && reveal !== undefined ? { reveal: { ...a.reveal, id: reveal } } : {}),
        ...(affects ? { affects } : {}),
        ...(participants ? { resizeParticipants: participants } : {}),
        ...(a.bury
          ? {
              bury: {
                ...a.bury,
                ...(atMin !== undefined ? { atMin } : {}),
                ...(atMax !== undefined ? { atMax } : {}),
              },
            }
          : {}),
      }),
    },
  ) as Affordance;
}
