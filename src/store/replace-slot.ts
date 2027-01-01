import type { projectDeparture } from '../drop-departure.js';
import { CapabilityMissingError } from '../errors.js';
import { arrangementOf } from '../focus/arrangement.js';
import {
  containerStrategy,
  drawnContainerState,
  focusLayoutInputs,
  type StrategyLookup,
} from '../focus/strategy-visibility.js';
import { machineIdentity } from '../fsm.js';
import { claimStrategySize, rebaseFloatSizeRecord } from '../layout/float-size-record.js';
import type { StripConfig } from '../layout/strip/config.js';
import { effectiveMinAxis, fillsRow, requestedAxis, shareAxis } from '../layout/strip/extent.js';
import { placedOf } from '../layout/strip/placed.js';
import { sizedByHints } from '../layout/strip/row.js';
import { turnedPreferredAxis } from '../layout/strip/shape.js';
import { layoutInput, layoutItem, layoutRow } from '../layout-node-adapter.js';
import type {
  AnyLayoutStrategy,
  FloatHook,
  HiddenItem,
  LayoutItem,
  Size,
} from '../layout-types.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { isRecord, sameConfig, strategyOptions } from '../same-config.js';
import { replacementSizingHints } from '../split-fit.js';
import type { SplitStrict } from '../split-types.js';
import { floatLayoutContext, floatViewport } from '../tear/hosts.js';
import { containerStateFor, floatContext, prepareFloatSlot } from '../tear.js';
import { trace } from '../trace.js';
import { renameStackSlot } from './container.js';
import { isSameRecord, isStillIn, replaceContainer, requireNode, type StoreCore } from './core.js';
import { captureContainerStrategy } from './installation.js';
import { arrange } from './move/order.js';
import { pin, release } from './pins.js';
import { getPinnedIndex } from './reads.js';
import { readTrialSize, recordTrialInput } from './trial.js';
import type { StoreView } from './view.js';
import { writeIdentity } from './write.js';

type AnyStrategy = AnyLayoutStrategy;

const splitRequests = new WeakMap<object, { key: keyof Size; extent: number }>();

/** The intrinsic request a mixed strip would lose when the replacement takes off the turn. */
function turnedSlotRequest(view: StoreView, parent: Node, node: Node, row: CapturedRow) {
  if (!Number.isFinite(node.hints?.turn)) return;
  const selection = arrangementOf(view, parent, parent.container?.config, row.strategy);
  if (selection?.arranges !== 'row' || !selection.takesTab(node)) return;
  const axis = selection.options.axis === 'y' ? 'y' : 'x';
  const key: keyof Size = axis === 'x' ? 'w' : 'h';
  const config = selection.options as StripConfig;
  const viewport = config.overflowMode === 'unplaced' ? row.viewport() : undefined;
  const main = viewport ? selection.area(viewport).size[key] : undefined;
  const { placed } = placedOf(selection.items(row.items), config, axis, main);
  const item = placed.find(({ id }) => id === node.id);
  if (
    !item ||
    fillsRow(item) ||
    requestedAxis(item, axis) !== undefined ||
    shareAxis(item, axis) !== undefined ||
    item.hints?.sizing?.[key] ||
    sizedByHints(placed, axis)
  )
    return;
  const preferred = turnedPreferredAxis(item, axis);
  if (preferred !== undefined)
    return { key, extent: Math.max(preferred, effectiveMinAxis(item, axis)) };
}

/** Whether the settled row drew the incoming child in the slot it inherited. */
export function keptSlotPosition(
  row: CapturedRow,
  input: ReturnType<CapturedRow['settledInput']>,
  incoming: NodeId,
  held: { x: number; y: number },
): boolean {
  const drawn = row.strategy.layout(input).placements.get(incoming);
  return drawn?.x === held.x && drawn.y === held.y;
}

/** A child's slot in its parent, read before another child takes it over. */
export interface CapturedSlot {
  /** Where the slot is in the parent's order. */
  readonly at: number;
  /** The pinned index the slot holds, or null. */
  readonly pinned: number | null;
  /** The incoming child's placement. The pin is left out; `restore` carries it. */
  readonly placement: Record<string, unknown>;
  /** The incoming child's sizing. For one that exists already, only what the slot overrides. */
  readonly hints: NodeHints | undefined;
  /** Once the incoming child is in the row: rename the outgoing one in the
   *  parent's state and config, and hand over its floating position. */
  transfer(): void;
  /** Once the outgoing child has left: the incoming one takes the index and the pin. */
  restore(promoted?: ReturnType<typeof projectDeparture>['replacement']): void;
}

/** Carry the outer floor, or let the promoted pane's floor follow it onto the new axis. */
export function inheritSlotFloor(placement: Record<string, unknown>, survivor: Node): void {
  const floor = survivor.membership?.placement.minMain;
  if (placement.minMain === undefined && floor !== undefined) placement.minMain = floor;
}

/** The placement a survivor inherits when its group gives up the outer slot. */
export function promotedSlotPlacement(
  group: Node,
  survivor: Node,
  size: Size | undefined,
  keepPin: boolean,
): Record<string, unknown> {
  const placement = { ...group.membership?.placement };
  if (!keepPin) delete placement.pinned;
  inheritSlotFloor(placement, survivor);
  rebaseFloatSizeRecord(placement, survivor, size);
  const previous = splitRequests.get(machineIdentity(group.lifecycle));
  const inherited = placement.size;
  if (previous && isRecord(inherited) && inherited[previous.key] === previous.extent) {
    const { [previous.key]: _written, ...rest } = inherited;
    if (Object.keys(rest).length) placement.size = rest;
    else delete placement.size;
  }
  return placement;
}

/**
 * `incoming` is about to take over `outgoing`'s slot. The only way one child
 * replaces another (`scripts/one-slot-replacement.grit`): everything a parent
 * keeps about a child is carried here, so an operation cannot miss some of it.
 */
export function captureSlot(
  c: StoreCore,
  outgoing: NodeId,
  incoming: NodeId,
  opts: { strict?: SplitStrict | undefined } = {},
): CapturedSlot {
  const store = c.store;
  const node = requireNode(c, outgoing);
  if (!node.membership) throw new CapabilityMissingError(outgoing, 'membership', 'captureSlot');
  const { parentId, placement: held } = node.membership;
  const parent = requireNode(c, parentId);
  const order = parent.container?.childOrder ?? [];
  const at = order.indexOf(outgoing);
  const pinned = getPinnedIndex(c.nodes, outgoing);
  const row = captureRow(store.truth, parent, outgoing, incoming);
  const float = prepareFloatSlot(store, node, incoming, row);
  // A survivor promoted out of its group is already a node, with hints of its own.
  const survivor = store.truth.getNode(incoming);
  const placement = survivor
    ? promotedSlotPlacement(node, survivor, float?.size, false)
    : { ...held };
  if (!survivor) {
    delete placement.pinned;
    float?.applyRecord(placement);
  }
  const request = !survivor && row && turnedSlotRequest(store.truth, parent, node, row);
  if (request) {
    const inheritedSize = isRecord(placement.size) ? placement.size : {};
    placement.size = { ...inheritedSize, [request.key]: request.extent };
  }
  const hints = survivor
    ? undefined
    : replacementSizingHints(store, node, opts.strict, {
        strategy: row?.strategy,
        natural: (row?.items.find(({ id }) => id === outgoing) ?? row?.itemOf(node))?.natural,
        size: (strip) => {
          const viewport = row?.viewport();
          if (!row || !viewport) return undefined;
          const input = row.inputAt(viewport, row.state());
          const { undeformedStrategy, undeformedState } = strip;
          if (!undeformedStrategy) return row.strategy.layout(input).placements.get(outgoing);
          return undeformedStrategy
            .layout(
              layoutInput(
                { items: strip.items(input.items), hidden: input.hidden ?? [] },
                { pointer: input.pointer },
                {
                  container: strip.area(input.container).size,
                  options: strip.options,
                  state: undeformedState ?? (strip.paged ? undefined : input.state),
                },
              ),
            )
            .placements.get(outgoing);
        },
      });
  const size = survivor && !float?.recorded ? undefined : float?.size;

  const writePlaced = (placed: Record<string, unknown>) => {
    const keys = row?.float?.hook.keys ?? [];
    const patch = claimStrategySize(keys, store.truth.getPlacement(incoming), placed);
    store.patchPlacement(incoming, patch, { force: true });
  };

  // The slot is this record's: a hook can remove it and register another under its ID, or replace
  // the parent. A new wrapper is registered by the time the slot is transferred to it.
  let heir = survivor;
  let renamedState = false;
  let positionRenamed = false;
  let unstored: ReturnType<NonNullable<typeof float>['place']>;

  return {
    at,
    pinned,
    placement,
    hints: size ? { ...hints, preferredSize: size } : hints,
    transfer() {
      heir ??= c.nodes.get(incoming);
      if (request && heir)
        writeIdentity(c, splitRequests, machineIdentity(heir.lifecycle), request);
      const recent = c.nodes.get(parentId)?.container?.recentIds;
      if (recent?.includes(outgoing)) {
        const recentIds = recent.map((id) => (id === outgoing ? incoming : id));
        replaceContainer(c, parentId, (cap) => ({ ...cap, recentIds }));
      }
      if (!row?.isCurrent()) return;
      const renamed = row.rename();
      const { options, placement: renamedPlacement } = renamed;
      renamedState = 'state' in renamed;
      positionRenamed = renamed.carriesPosition === true;
      const placed = renamedState || positionRenamed ? undefined : float?.place();
      if (renamedPlacement) {
        if (positionRenamed) writePlaced(renamedPlacement);
        else store.patchPlacement(incoming, renamedPlacement, { force: true });
      } else if (!renamedState && float?.withoutGeometry) {
        trace(
          'store',
          `replace slot: carried floating placement without geometry for ${outgoing} → ${incoming}`,
        );
      }
      if (placed?.implicitAt) unstored = placed;
      else if (placed && Object.keys(placed.placement).length > 0) {
        writePlaced(placed.placement);
      }
      const next = renamedState ? renamed.state : placed?.state;
      const writesState = renamedState || next !== undefined;
      if (writesState && next !== store.truth.getContainerState(parentId)) {
        store.setContainerState(parentId, next, { force: true });
      }
      if (options) renameStackSlot(c, parentId, options);
      trace('store', `replace slot: ${outgoing} → ${incoming} in ${parentId}@${at}`, {
        state: writesState,
        config: options ? Object.keys(options) : [],
      });
    },
    restore(promoted) {
      const live = c.nodes.get(parentId)?.container;
      if (!live || !isSameRecord(c, parentId, parent.lifecycle)) return;
      if (!heir || !isStillIn(c, heir, parent)) return;
      const slot = live.allowsPinning ? pinned : null;
      const predecessors = order
        .slice(0, at)
        .map((id) => (promoted?.group.id === id ? promoted.survivor.id : id));
      if (slot === null) release(c, incoming);
      arrange(c, parentId, { replacement: incoming, predecessors, slot });
      if (slot !== null) pin(c, incoming);
      if (positionRenamed) return;
      // A child that inherits the implicit position stays implicit, so its neighbors keep theirs.
      const held = renamedState ? float?.position : unstored?.implicitAt;
      const viewport = row?.float?.viewport;
      if (!held || !viewport || !row?.isCurrent()) return;
      const input = row.settledInput(viewport);
      if (keptSlotPosition(row, input, incoming, held)) return;
      const placed = renamedState ? float?.placeRenamed(input.state) : unstored;
      if (!placed) return;
      if (Object.keys(placed.placement).length > 0) writePlaced(placed.placement);
      if (placed.state !== undefined && placed.state !== input.state)
        store.setContainerState(parentId, placed.state, { force: true });
    },
  };
}

type RenamedSlot = {
  state?: unknown;
  options?: Record<string, unknown>;
  placement?: Record<string, unknown>;
  carriesPosition?: boolean;
};

/** The parent's row and strategy as they stand before the replacement. */
export interface CapturedRow {
  strategy: AnyStrategy;
  /** Set when the parent floats children. */
  float: { hook: FloatHook; viewport: Size | undefined } | undefined;
  /** The extent its layout is handed, unknown until something measures it. */
  viewport(): Size | null | undefined;
  items: LayoutItem[];
  /** A child the row leaves out, such as a hidden one, as its layout would read it. */
  itemOf(child: Node): LayoutItem;
  /** What the strategy's layout would be handed. */
  inputAt(
    container: Size,
    state: unknown,
    incumbent?: LayoutItem,
  ): ReturnType<typeof layoutInput<unknown>>;
  /** The same for the row as it stands now, after the replacement. */
  settledInput(container: Size, projected?: StoreView): ReturnType<typeof layoutInput<unknown>>;
  isCurrent(): boolean;
  /** The parent's state as its layout would see it: persisted, or seeded. */
  state(): unknown;
  options(): Record<string, unknown>;
  /** What the strategy keeps, renamed. Each part is absent when renaming left it alone. */
  rename(): RenamedSlot;
}

/**
 * What `strategy` keeps about a container's children once `to` has taken
 * `from`'s slot. Each part is absent when renaming left it alone, so a caller
 * writes, or projects, only what changed: a `state` there but undefined resets it.
 */
function renamedChild(
  strategy: AnyStrategy,
  {
    childOrder,
    row,
    outgoing,
    state: before,
    ...input
  }: {
    from: NodeId;
    to: NodeId;
    /** The container's children before the replacement, hidden ones included. */
    childOrder: readonly NodeId[];
    /** What its layout is handed of them. */
    row: { items: LayoutItem[]; hidden: HiddenItem[] };
    /** `from` as its layout would read it, for a row that leaves it out. */
    outgoing(): LayoutItem;
    /** Persisted state, or what the strategy seeds without it. */
    state: unknown;
    options: Record<string, unknown>;
  },
): RenamedSlot {
  if (!strategy.renameChild) return {};
  const { items, hidden } = withOutgoing(row, input.from, childOrder, outgoing);
  const renamed = strategy.renameChild({
    ...input,
    items,
    ...(hidden.length > 0 ? { hidden } : {}),
    hasChild: (id) => childOrder.includes(id as NodeId),
    state: before,
  });
  return {
    ...(renamed && 'state' in renamed && renamed.state !== before ? { state: renamed.state } : {}),
    ...(renamed?.options ? { options: renamed.options } : {}),
    ...(renamed?.placement ? { placement: renamed.placement } : {}),
  };
}

/** `row` with `from` in its slot, though it is hidden or its host leaves it out. */
function withOutgoing(
  row: { items: LayoutItem[]; hidden: HiddenItem[] },
  from: NodeId,
  childOrder: readonly NodeId[],
  outgoing: () => LayoutItem,
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  if (row.items.some(({ id }) => id === from)) return row;
  const following = new Set<string>(childOrder.slice(childOrder.indexOf(from) + 1));
  const next = row.items.findIndex(({ id }) => following.has(id));
  const at = next < 0 ? row.items.length : next;
  const item = outgoing();
  const { placement } = item;
  const own: HiddenItem = { id: from, before: at, ...(placement ? { placement } : {}) };
  const later = (id: string) => following.has(id);
  const others = row.hidden.filter(({ id }) => id !== from);
  return {
    items: [...row.items.slice(0, at), item, ...row.items.slice(at)],
    hidden: [
      ...others.filter(({ id }) => !later(id)),
      own,
      ...others.filter(({ id }) => later(id)).map((h) => ({ ...h, before: h.before + 1 })),
    ],
  };
}

/**
 * Read `parent`'s row from `view`, just before `to` takes `from`'s slot in it. A projection hands
 * in the tree as the operation would find it, so its hooks are asked what the commit asks them.
 */
export function captureRow(
  view: StoreView,
  parent: Node,
  from: NodeId,
  to: NodeId,
  lookup?: Pick<StrategyLookup, 'supplied'>,
): CapturedRow | undefined {
  const { store } = view;
  const outgoing = view.getNode(from);
  if (!outgoing) return undefined;
  // Promotion of an existing pane inherits rendered sizing only from a known float layout.
  const includeBuiltIn = view.getNode(to) === undefined;
  const float = floatContext(view, from, includeBuiltIn);
  const strategy = float?.strategy ?? containerStrategy(store, parent, lookup);
  if (!strategy) return undefined;
  // One view answers for all of it: two can filter, measure and hover the container differently.
  const ctx = floatLayoutContext(store, parent, strategy);
  // Noted only where a layout is run, so a drag over a strategy never asked keeps its trial.
  const input = (
    row: Parameters<typeof layoutInput>[0],
    rest: Parameters<typeof layoutInput<unknown>>[2],
  ) => {
    recordTrialInput(store, () =>
      sameConfig(floatLayoutContext(store, parent, strategy).pointer, ctx.pointer),
    );
    return layoutInput(row, ctx, rest);
  };
  const stored = view.getContainerState(parent.id);
  const readDrawn = () => {
    const inputs = focusLayoutInputs(store, parent);
    return drawnContainerState(stored, inputs.strategy === strategy ? inputs.noted : undefined);
  };
  const drawn = readDrawn();
  recordTrialInput(store, () => Object.is(drawn, readDrawn()));
  const options = () => strategyOptions(view.getNode(parent.id)?.container?.config);
  const readNatural = (read: () => Size | undefined) => readTrialSize(store, read);
  const viewport =
    float && readTrialSize(store, () => floatContext(view, from, includeBuiltIn)?.viewport);
  const row = layoutRow(view, parent.id, ctx, { readNatural });
  const { items } = row;
  let seeded: { state: unknown } | undefined;
  const state = () => {
    const persisted = view.getContainerState(parent.id);
    if (!Object.is(persisted, stored)) return persisted;
    if (drawn !== undefined) return drawn;
    seeded ??= {
      state: containerStateFor(view, parent.id, strategy, { items, options: options() }),
    };
    return seeded.state;
  };
  return {
    strategy,
    float: float?.strategy.float && { hook: float.strategy.float, viewport },
    viewport: () => readTrialSize(store, () => floatViewport(store, parent, strategy)),
    items,
    itemOf: (child) => layoutItem(view, child, ctx, { readNatural }),
    inputAt(container, state, incumbent) {
      const hiddenIndex = incumbent ? row.hidden.findIndex(({ id }) => id === incumbent.id) : -1;
      if (!incumbent || hiddenIndex < 0) {
        return input(row, { container, state, options: options() });
      }
      const { before } = row.hidden[hiddenIndex]!;
      const projected = [...items];
      projected.splice(before, 0, incumbent);
      const hidden = row.hidden.flatMap((item, index) =>
        index === hiddenIndex
          ? []
          : [index > hiddenIndex ? { ...item, before: item.before + 1 } : item],
      );
      return input(
        { items: projected, hidden },
        {
          container,
          state,
          options: options(),
        },
      );
    },
    settledInput(container, projected = view) {
      const settled = layoutRow(projected, parent.id, ctx, { readNatural });
      const config = strategyOptions(projected.getNode(parent.id)?.container?.config);
      const state = containerStateFor(projected, parent.id, strategy, {
        items: settled.items,
        options: config,
      });
      return input(settled, { container, state, options: config });
    },
    isCurrent: captureContainerStrategy(store, parent.id),
    state,
    options,
    rename() {
      const renamed = renamedChild(strategy, {
        from,
        to,
        childOrder: parent.container?.childOrder ?? [],
        row,
        outgoing: () => layoutItem(view, outgoing, ctx, { readNatural }),
        state: state(),
        options: options(),
      });
      const patch = renamed.placement;
      if (patch && strategy.float?.keys.some((key) => Object.hasOwn(patch, key)))
        renamed.carriesPosition = true;
      return renamed;
    },
  };
}
