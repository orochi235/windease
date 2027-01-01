import {
  FLOAT_SIZE_RECORD,
  type FloatSizeRecord,
  PRIVATE_FLOAT_SIZE_RECORD,
  readFloatSizeRecord,
} from '../layout/float-size-record.js';
import { FLOAT_DRAWN_SIZE, type SizedFloatHook } from '../layout/floating.js';
import { itemSize, tearSizeOf } from '../layout/item-place.js';
import { placementOf } from '../layout/placement-of.js';
import { layoutItem } from '../layout-node-adapter.js';
import type { FloatHook, LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { samePlacementValue, strategyOptions } from '../same-config.js';
import { replacementSizingHints } from '../split-fit.js';
import type { MutateOptions, Store } from '../store/index.js';
import type { CapturedRow } from '../store/replace-slot.js';
import { prepareRelease } from './departure.js';
import { floatContext } from './hosts.js';
import {
  assertDockUnlocked,
  carriesFloat,
  dockedWrapperHints,
  dockPlacementFor,
  dockPreferredSize,
  holdsFloat,
  unzoomedItem,
} from './metadata.js';
import type { AnyStrategy } from './types.js';

/** The size a floating strategy gives an item of its own, before anything it snaps to. */
function ownSize(hook: FloatHook, item: LayoutItem): Size | undefined {
  const drawnSize = (hook as SizedFloatHook<unknown>)[FLOAT_DRAWN_SIZE] ?? itemSize;
  const size = drawnSize(item);
  return size && size.w > 0 && size.h > 0 ? size : undefined;
}

/** The size a wrapper takes from `incumbent`: its own with no zoom, else the one it is drawn at.
 *  Undefined for a zoomed window with none of its own, since what it is drawn at is the zoom's. */
function wrapSize(strategy: AnyStrategy, incumbent: LayoutItem, position?: Size): Size | undefined {
  const { float: hook } = strategy;
  if (!hook) return undefined;
  const resting = unzoomedItem(strategy, incumbent);
  const own = ownSize(hook, resting);
  const zoomed = placementOf(resting).size !== placementOf(incumbent).size;
  return own ?? (position && !zoomed ? { w: position.w, h: position.h } : undefined);
}

function replacementFloatRecord(
  store: Store,
  pane: Node,
  strategy: AnyStrategy,
  incumbent: LayoutItem,
  size: Size | undefined,
): FloatSizeRecord | undefined {
  const held = readFloatSizeRecord(pane.membership?.placement ?? {})?.record;
  const torn = size && tearSizeOf(incumbent);
  if (!torn && held?.strategyPlacementSize === undefined) return undefined;
  const restored = { ...pane, hints: dockedWrapperHints(store, pane.id, strategy) ?? {} };
  return {
    ...(torn
      ? { wrote: size, prior: replacementSizingHints(store, restored)?.preferredSize ?? null }
      : {}),
    ...(held?.strategyPlacementSize !== undefined
      ? { strategyPlacementSize: held.strategyPlacementSize }
      : {}),
    ...(held?.priorPlacementSize !== undefined
      ? { priorPlacementSize: held.priorPlacementSize }
      : {}),
  };
}

/** Replace the original pane's size record with the wrapper's own metadata. */
function applyFloatWrapperRecord(
  placement: Record<string, unknown>,
  recordKey: string | undefined,
  wrapperRecord: FloatSizeRecord | undefined,
): void {
  if (recordKey) delete placement[recordKey];
  if (wrapperRecord) {
    const key = Object.hasOwn(placement, PRIVATE_FLOAT_SIZE_RECORD)
      ? FLOAT_SIZE_RECORD
      : PRIVATE_FLOAT_SIZE_RECORD;
    placement[key] = wrapperRecord;
  }
}

function samePlacement(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return Object.keys({ ...a, ...b }).every((key) => samePlacementValue(a[key], b[key]));
}

/** A floating child's slot, found by its drawn position and placed there again
 *  under another id. */
function placeFloatSlot(
  row: CapturedRow,
  incumbent: LayoutItem,
  seeded: unknown,
  explicit: boolean,
  rename: ReturnType<CapturedRow['rename']>,
) {
  const { strategy, float, items } = row;
  if (!float?.viewport) return undefined;
  const { hook, viewport } = float;
  const options = row.options();
  const release = (state: unknown) =>
    hook.release ? hook.release({ id: incumbent.id, state }) : state;
  const released = rename.carriesPosition ? seeded : release(seeded);
  const implicit = hook.hasImplicitPosition?.(incumbent, options);
  const renamed = 'state' in rename || rename.carriesPosition === true;
  if (!renamed && !implicit && hook.release && !explicit && released === seeded) return undefined;
  const inheritsPlacement = !renamed && !implicit && !hook.release;
  const locate = (input: ReturnType<CapturedRow['inputAt']>) =>
    strategy.layout(input).placements.get(incumbent.id);
  const original = row.inputAt(viewport, seeded, incumbent);
  const position = locate(original);
  if (!position) return undefined;
  const residents = items.filter((item) => item.id !== incumbent.id);
  return {
    position,
    renamed,
    place(id: NodeId, state: unknown, keepPosition = false) {
      if (rename.carriesPosition) return undefined;
      const input =
        keepPosition || state === seeded ? original : row.inputAt(viewport, state, incumbent);
      const at = input === original ? position : locate(input);
      const { pointer } = input;
      if (!at) return undefined;
      const ask = (child: string) =>
        hook.place({
          id: child,
          at: { x: at.x, y: at.y },
          ...(pointer ? { pointer } : {}),
          state: state === seeded ? released : release(state),
          size: ownSize(hook, incumbent) ?? { w: at.w, h: at.h },
          incumbent,
          options,
          items: residents,
          container: viewport,
        });
      const placed = ask(id);
      // Nothing in the answer names the child, so the placement the wrapper copied stands: it is
      // the stored position, where this one starts from the drawn one.
      if (
        inheritsPlacement &&
        placed.state === undefined &&
        samePlacement(placed.placement, ask(incumbent.id).placement)
      )
        return undefined;
      return { ...placed, implicitAt: implicit && placed.state === undefined ? at : undefined };
    },
  };
}

/** What a floating parent hands from `pane` to `incoming`, read from one tree: the size of the
 *  slot, and where the parent's hook places it again. Undefined for a parent that does not float. */
export function floatSlotIn(
  row: CapturedRow | undefined,
  pane: Node,
  incoming: NodeId,
  rename?: ReturnType<CapturedRow['rename']>,
) {
  if (!row?.float) return undefined;
  const { hook } = row.float;
  const placement = pane.membership?.placement ?? {};
  const incumbent = row.items.find((item) => item.id === pane.id) ?? row.itemOf(pane);
  const seeded = row.state();
  const explicit = carriesFloat(hook.keys, placement);
  const floats = holdsFloat(row.strategy, placement, () => incumbent, row.options());
  const slot =
    floats && row.float.viewport
      ? placeFloatSlot(row, incumbent, seeded, explicit, rename ?? row.rename())
      : undefined;
  return {
    floats,
    incumbent,
    seeded,
    slot,
    /** Undefined where renaming the pane in the parent's state carries its position. */
    placed: slot?.renamed ? undefined : slot?.place(incoming, seeded),
    size: floats ? wrapSize(row.strategy, incumbent, slot?.position) : undefined,
    record: readFloatSizeRecord(placement),
  };
}

/** What a floating parent adds to a replacement: the size the slot had, its
 *  size record, and its position when renaming does not carry it. @internal */
export function prepareFloatSlot(
  store: Store,
  pane: Node,
  incoming: NodeId,
  row: CapturedRow | undefined,
) {
  const held = floatSlotIn(row, pane, incoming);
  if (!row || !held) return undefined;
  const { floats, incumbent, seeded, slot, placed, size, record } = held;
  if (placed) store.assertPlacementPatch(pane.id, placed.placement, { force: true });
  const wrapperRecord = floats
    ? replacementFloatRecord(store, pane, row.strategy, incumbent, size)
    : undefined;
  return {
    size,
    withoutGeometry: floats && !row.float?.viewport,
    /** Whether the slot's size is one a float gave the pane in it. */
    recorded: record?.record.wrote !== undefined,
    position: slot?.position,
    placeRenamed(state: unknown) {
      return slot?.place(incoming, state, true);
    },
    /** Rewrite the pane's size record in `target` as a new wrapper's own. */
    applyRecord(target: Record<string, unknown>) {
      applyFloatWrapperRecord(target, record?.key, wrapperRecord);
    },
    /** `implicitAt` is where the slot was drawn when no position was stored for it. */
    place() {
      const state = row.state();
      return state === seeded ? placed : slot?.place(incoming, state);
    },
  };
}

function wrapDock(store: Store, id: NodeId, clearSplitSizes: boolean) {
  const from = floatContext(store.truth, id);
  const pane = store.truth.getNode(id);
  const placement = pane?.membership?.placement;
  if (!from || !pane || !placement) return undefined;
  const options = strategyOptions(from.parent.container?.config);
  const item = () => layoutItem(store.truth, pane, from.context);
  if (!holdsFloat(from.strategy, placement, item, options)) return undefined;
  const { record, patch } = dockPlacementFor(store, id, from.strategy);
  if (clearSplitSizes) delete patch.size;
  return { from, record, patch };
}

/** Validate pane-local float cleanup before the replacement can write it. */
export function assertFloatWrapPlacement(
  store: Store,
  id: NodeId,
  clearSplitSizes: boolean,
  opts?: MutateOptions,
): void {
  const dock = wrapDock(store, id, clearSplitSizes);
  if (dock) assertDockUnlocked(store, id, dock, opts);
}

/** Clear what floating wrote on each of `ids` as it leaves for `wrapperId`. */
export function prepareWrapDock(
  store: Store,
  ids: readonly NodeId[],
  wrapperId: NodeId,
  clearSplitSizes: boolean,
) {
  const dock = ids.flatMap((id) => {
    const preparation = wrapDock(store, id, clearSplitSizes);
    if (!preparation) return [];
    const { from, patch, record } = preparation;
    store.assertPlacementPatch(id, patch, { force: true });
    const release = prepareRelease(
      store,
      id,
      from.parent.id,
      wrapperId,
      from.strategy,
      { force: true },
      true,
    );
    return [{ id, patch, record, release }];
  });
  return {
    applyMetadata(id: NodeId) {
      const entry = dock.find((candidate) => candidate.id === id);
      if (!entry) return;
      if (Object.keys(entry.patch).length > 0)
        store.patchPlacement(id, entry.patch, { force: true });
      const preferredSize = dockPreferredSize(store, id, entry.record);
      if (preferredSize !== undefined)
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
    },
    departed(id: NodeId, parent: NodeId, strategy: AnyStrategy) {
      dock.find((entry) => entry.id === id)?.release?.departed(id, parent, strategy);
    },
    release() {
      for (const entry of dock) entry.release?.release();
    },
  };
}
