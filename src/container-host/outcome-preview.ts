import type { CollapseDrag } from '../collapse.js';
import type { DropTrials } from '../dnd/DragEngine/accept/outcomes.js';
import { tryHandPreview } from '../dnd/hand-preview.js';
import { arrangementOf } from '../focus/arrangement.js';
import { mapChannelRects } from '../layout/channel-rects.js';
import { PACK_EPSILON } from '../layout/pack.js';
import { layoutRow, runStrategyWithOptions } from '../layout-node-adapter.js';
import type {
  Affordance,
  HostPreview,
  LayoutResult,
  LayoutStrategy,
  Overflow,
  PlacedRect,
  RectChannelKeys,
  Size,
  StickyInset,
} from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import { strategyOptions } from '../same-config.js';
import { wrapperSlotNaturalSize } from '../split-fit.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import type { StoreView } from '../store/view.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';

/** What a container is laid out with, besides the tree. */
export interface OutcomeLayoutInputs {
  readonly viewport: Size;
  readonly registry: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
  readonly natural?: ReadonlyMap<string, Size>;
  /** The host's filter over its own children. */
  readonly includeChild?: (node: Node) => boolean;
  /** The drag in flight, for the collapse policy. */
  readonly drag?: CollapseDrag;
  readonly pointer?: { x: number; y: number };
  /** The sample's cursor, handed on only while the dragged child is laid out here. */
  readonly preview?: Pick<HostPreview, 'insertId' | 'cursor'>;
}

/** Lay out `parentId` as `tree` holds it: the post-drop layout when `tree` is a trial's outcome. */
export function layoutOutcome(
  tree: StoreView,
  parentId: NodeId,
  { viewport, registry, natural, includeChild, drag, pointer, preview }: OutcomeLayoutInputs,
): LayoutResult<NodeId, unknown> {
  const container = tree.getNode(parentId)?.container;
  const strategy = container && registry.get(container.strategyId);
  if (!container || !strategy) {
    trace(
      'layout',
      `outcome: ${parentId} not laid out, ${container ? `no strategy ${container.strategyId}` : 'no container'}`,
    );
    return { placements: new Map(), affordances: [] };
  }
  const options = strategyOptions(container.config);
  const ctx = { natural, drag, includeChild, pointer, registry };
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
    if (strategyId === undefined || store.truth.getNode(id) || registry.has(strategyId)) continue;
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
): PreviewRun | undefined {
  const { registry } = inputs;
  const supplied = preview.outcome;
  const trial = supplied
    ? supplied.refresh
      ? supplied.refresh()
      : supplied
    : tryHandPreview(store, parentId, preview, registry, trials());
  const outcome = trial && usableOutcomeFor(store, parentId, registry, trial);
  if (!outcome) return undefined;
  trace(
    'layout',
    `preview: ${parentId} from the outcome of ${preview.insertId} → ${outcome.targetId}`,
  );
  const result = previewLayout(store, outcome, {
    ...inputs,
    sourceId: preview.insertId as NodeId,
    parentId,
    preview: { insertId: preview.insertId, cursor: preview.cursor },
  });
  return result && { outcome, result };
}

/** What {@link previewLayout} lays out: `parentId` as the drop of `sourceId` leaves it. */
export interface PreviewPlacementInputs extends OutcomeLayoutInputs {
  readonly sourceId: NodeId;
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
  /** The id the host draws `id` as, or undefined for a wrapper the drop creates. */
  const drawnAs = (id: NodeId): NodeId | undefined => {
    if (created(id)) return undefined;
    if (id === sourceId) return id;
    // The host renders the published tree. A throttle can hold it behind truth by
    // an unsplit, so the survivor can be mounted several dissolved groups deep.
    let drawn = id;
    for (
      let mounted = store.published.getParent(id);
      mounted && mounted.id !== parentId && !tree.getNode(mounted.id);
      mounted = store.published.getParent(mounted.id)
    )
      drawn = mounted.id;
    return drawn;
  };
  const filter =
    includeChild &&
    ((child: Node) => {
      if (!created(child.id)) {
        const drawn = drawnAs(child.id);
        const mounted =
          drawn !== child.id && drawn !== undefined ? store.published.getNode(drawn) : undefined;
        return includeChild(mounted || child);
      }
      // The new wrapper takes an existing host child's slot.
      const held = store.truth
        .getChildren(parentId)
        .find(
          ({ id }) => id !== sourceId && tree.getAncestors(id).some(({ id }) => id === child.id),
        );
      return held !== undefined && includeChild(held);
    });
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
  const { sourceId, parentId, registry, natural } = inputs;
  const tree = trial.reader;
  const { created, drawnAs, includeChild } = createPreviewProjection(store, trial, inputs);
  /**
   * A content-sized wrapper the drop creates has no element to measure yet,
   * so it borrows the measurement of the pane it takes the slot of.
   */
  const withWrapperSizes = () => {
    if (!natural) return natural;
    let out: Map<string, Size> | undefined;
    for (const child of tree.getChildren(parentId)) {
      if (!created(child.id) || !child.hints?.sizing || natural.has(child.id)) continue;
      const held = tree.getChildren(child.id).find(({ id }) => id !== sourceId && natural.has(id));
      if (!held) continue;
      const mounted = store.truth.getNode(held.id) ?? held;
      const size = wrapperSlotNaturalSize(store, child, mounted, natural.get(held.id));
      if (!size) continue;
      trace('layout', `preview: new wrapper ${child.id} measured as ${held.id}`);
      out ??= new Map(natural);
      out.set(child.id, size);
    }
    return out ?? natural;
  };
  const { drag, preview } = inputs;
  const measured = withWrapperSizes();
  const result = layoutOutcome(tree, parentId, {
    ...inputs,
    ...(measured ? { natural: measured } : {}),
    ...(includeChild ? { includeChild } : {}),
  });
  if (result.isPreview === false) return undefined;
  const arrangement = (id: NodeId) => {
    const node = tree.getNode(id);
    const container = node?.container;
    return (
      node &&
      container &&
      arrangementOf(tree, node, container.config, registry.get(container.strategyId))?.arranges
    );
  };
  const isRowWrapper = (id: NodeId) => created(id) && arrangement(id) === 'row';
  const withholdsSplit = (id: NodeId, layout: LayoutResult<NodeId, unknown>) =>
    arrangement(id) !== 'stack' && layout.unplaced?.some(isRowWrapper);
  if (withholdsSplit(parentId, result)) return undefined;
  const placements = new Map<NodeId, PlacedRect>();
  const channels = new Map<NodeId, Record<string, number>>();
  const channelRects = new Map<string, RectChannelKeys>();
  const sticky = new Map<NodeId, StickyInset>();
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
  let dropsChild = false;
  interface Frame {
    layout: LayoutResult<NodeId, unknown>;
    id: NodeId;
    rect: PlacedRect;
    offset: { x: number; y: number };
  }
  const place = (frame: Frame, ancestors: readonly Frame[] = []) => {
    const { id, offset } = frame;
    const rect = { ...frame.rect, x: frame.rect.x + offset.x, y: frame.rect.y + offset.y };
    if (created(id)) {
      const inner = layoutOutcome(tree, id, {
        viewport: { w: rect.w, h: rect.h },
        registry,
        ...(natural ? { natural } : {}),
        ...(drag ? { drag } : {}),
        ...(inputs.pointer
          ? {
              pointer: {
                x: inputs.pointer.x - rect.x,
                y: inputs.pointer.y - rect.y,
              },
            }
          : {}),
        ...(preview
          ? {
              preview: {
                insertId: preview.insertId,
                cursor: { x: preview.cursor.x - rect.x, y: preview.cursor.y - rect.y },
              },
            }
          : {}),
      });
      trace('layout', `preview: new wrapper ${id} places ${inner.placements.size}`);
      isPreview = inner.isPreview ?? isPreview;
      if (isRowWrapper(id)) {
        showsSplit = true;
        if (inner.unplaced?.length) dropsChild = true;
      }
      if (inner.isPreview === false || withholdsSplit(id, inner)) dropsChild = true;
      if (inner.overflow) {
        const { w, h, left = 0, top = 0 } = inner.overflow;
        // An edge the group's own content stays within reaches no further than its panes.
        reach({
          left: left > 0 ? rect.x - left : 0,
          top: top > 0 ? rect.y - top : 0,
          right: w > 0 ? rect.x + rect.w + w : 0,
          bottom: h > 0 ? rect.y + rect.h + h : 0,
        });
      }
      for (const [child, r] of inner.placements) {
        place({ layout: inner, id: child, rect: { ...r, z: rect.z }, offset: rect }, [
          ...ancestors,
          frame,
        ]);
      }
      return;
    }
    const drawn = drawnAs(id)!;
    if (drawn !== id) trace('layout', `preview: survivor ${id} drawn as ${drawn}`);
    placements.set(drawn, rect);
    for (const owner of [...ancestors, frame]) {
      const values = owner.layout.channels?.get(owner.id);
      if (!values) continue;
      const defs = owner.layout.channelRects;
      for (const def of defs ?? []) {
        channelRects.set(JSON.stringify([def.x, def.y, def.w, def.h]), def);
      }
      const projected = mapChannelRects(
        { ...owner.layout, channels: new Map([[owner.id, values]]) },
        (r) => projectSlotChannel(r, owner.rect, owner.offset, rect),
      )?.get(owner.id);
      channels.set(drawn, { ...channels.get(drawn), ...projected });
    }
    const slot = ancestors[0] ?? frame;
    const inset = result.sticky?.get(slot.id);
    if (inset) sticky.set(drawn, insetWithinSlot(inset, slot.rect, rect));
    if (ancestors.length) {
      reach({ left: rect.x, top: rect.y, right: rect.x + rect.w, bottom: rect.y + rect.h });
    }
  };
  for (const [id, rect] of result.placements)
    place({ layout: result, id, rect, offset: { x: 0, y: 0 } });
  if (dropsChild || (showsSplit && !placements.has(sourceId))) return undefined;
  const keyed = <V>(map: ReadonlyMap<NodeId, V> | undefined) => {
    if (!map) return undefined;
    const out = new Map<NodeId, V>();
    for (const [id, value] of map) {
      const drawn = drawnAs(id);
      if (drawn !== undefined) out.set(drawn, value);
    }
    return out;
  };
  const out: LayoutResult<NodeId, unknown> = {
    ...result,
    placements,
    affordances: result.affordances.flatMap((a) => {
      const handle = handleAsDrawn(a, (id) =>
        result.placements.has(id as NodeId)
          ? drawnAs(id as NodeId)
          : created(id as NodeId)
            ? undefined
            : id,
      );
      return handle ? [handle] : [];
    }),
  };
  if (result.unplaced) {
    out.unplaced = result.unplaced.flatMap((id) => {
      const drawn = drawnAs(id);
      return drawn === undefined ? [] : [drawn];
    });
  }
  if (isPreview !== undefined) out.isPreview = isPreview;
  const measurement = keyed(result.unplacedMeasureWidths);
  if (measurement) out.unplacedMeasureWidths = measurement;
  for (const [id, values] of keyed(result.channels) ?? []) {
    if (!channels.has(id)) channels.set(id, values);
  }
  for (const [id, value] of keyed(result.sticky) ?? []) {
    if (!sticky.has(id)) sticky.set(id, value);
  }
  if (channels.size) out.channels = channels;
  if (channelRects.size) out.channelRects = [...channelRects.values()];
  if (sticky.size) out.sticky = sticky;
  if (result.overflow || overflow.w || overflow.h || overflow.left || overflow.top) {
    out.overflow = overflow;
  }
  return out;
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
  return projected;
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
    const out = list?.map(drawn);
    return out?.some((id) => id === undefined) ? null : (out as string[] | undefined);
  };
  const childId = a.childId === undefined ? undefined : drawn(a.childId);
  const affects = ids(a.affects);
  const participants = ids(a.resizeParticipants);
  const atMin = a.bury?.atMin === undefined ? undefined : drawn(a.bury.atMin);
  const atMax = a.bury?.atMax === undefined ? undefined : drawn(a.bury.atMax);
  if (
    childId !== a.childId ||
    affects === null ||
    participants === null ||
    (a.bury?.atMin !== undefined && atMin === undefined) ||
    (a.bury?.atMax !== undefined && atMax === undefined)
  )
    return undefined;
  return {
    ...a,
    ...(childId !== undefined ? { childId } : {}),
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
  };
}
