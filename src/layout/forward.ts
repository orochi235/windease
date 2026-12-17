import type {
  Affordance,
  DropPreview,
  HiddenItem,
  LayoutCell,
  LayoutEvent,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  LayoutStrategyHooks,
  Size,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { placementOf } from './placement-of.js';
import { withPreviewCell, withPreviewItem } from './preview-items.js';

type Direction = 'left' | 'right' | 'up' | 'down';
type Point = { x: number; y: number };

type LayoutViewport = NonNullable<LayoutEvent['layoutViewport']>;

export function mapLayoutViewport(
  { x, y, w, h }: LayoutViewport,
  point: (p: Point) => Point,
): LayoutViewport {
  const corners = [
    point({ x, y }),
    point({ x: x + w, y }),
    point({ x, y: y + h }),
    point({ x: x + w, y: y + h }),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}

/**
 * The wrapper's side of a forwarded call, before `InnerView` turns it into the
 * inner strategy's. `container` is absent where the hook is not handed one
 * (`canAccept`, `navigate`, a `land` with no host size), and `state` is the
 * wrapper's own: handed to `reduce`, `command` and `land`, read from the store
 * for `canAccept` and `cellAt`, or supplied by the host for `dispatchAffordance`.
 */
export interface ViewContext<TState> {
  items: LayoutItem[];
  options: Record<string, unknown>;
  container?: Size;
  state?: TState | undefined;
  affordance?: Affordance;
  pointer?: Point;
}

/**
 * How a wrapping strategy presents itself to the strategy inside it. Each
 * field carries one kind of argument from the wrapper's frame into the inner
 * strategy's; an absent field passes it through unchanged.
 */
export interface InnerView<TState, TInner> {
  /** The children the inner strategy sees. */
  items?(ctx: ViewContext<TState>): LayoutItem[];
  /** Remap hidden slots using the same visible subset as the inner layout. */
  hidden?(hidden: HiddenItem[], ctx: ViewContext<TState>, shown: LayoutItem[]): HiddenItem[];

  /** The inner strategy's config. */
  options?(options: Record<string, unknown>): Record<string, unknown>;
  /** Rewrites an inner config patch into the wrapper's config. */
  writeOptions?(patch: unknown, options: Record<string, unknown>): unknown;
  /** The area the inner strategy lays out in. */
  container?(container: Size, options: Record<string, unknown>): Size;
  /** A point in the wrapper's frame, in the inner strategy's. */
  point?(point: Point, ctx: ViewContext<TState> & { container: Size }): Point;
  viewport?(
    viewport: LayoutViewport,
    ctx: ViewContext<TState> & { container: Size },
  ): LayoutViewport;
  /** Convert a hover point independently when hit-testing uses drawn geometry. */
  pointer?(point: Point, ctx: ViewContext<TState> & { container: Size }): Point;
  /** Defaults to carrying absolute event points through `point`, deltas unchanged. */
  event?(event: LayoutEvent, ctx: ViewContext<TState> & { container: Size }): LayoutEvent;
  affordance?(affordance: Affordance, ctx: ViewContext<TState> & { container: Size }): Affordance;
  direction?(direction: Direction, options: Record<string, unknown>): Direction;
  /** Affordances the wrapper answers itself, which never reach the inner strategy. */
  owns?(affordanceId: string): boolean;
  scopedAffordances?: boolean;
  /** Where the inner strategy's state lives in the wrapper's. Absent: they share one. */
  state?: { inner(state: TState): TInner; wrap(state: TState, inner: TInner): TState };
}

/** The hooks `forwardInner` can forward. `layout`, `initialState` and `float` answer
 *  about the wrapper's own output, so each wrapper writes its own; `getDropPreview`
 *  goes through `forwardPreview`, since only the wrapper's layout can reshape it. */
export const FORWARDED_HOOKS = [
  'reduce',
  'dispatchAffordance',
  'command',
  'land',
  'depart',
  'canAccept',
  'navigate',
  'cellAt',
] as const;
export type ForwardedHook = (typeof FORWARDED_HOOKS)[number];

type Hooks<TState> = Partial<Pick<LayoutStrategyHooks<TState, string, unknown>, ForwardedHook>>;

const INNER_PREFIX = 'inner:';

type ConfigStore = Pick<Store, 'getNodeTruth' | 'updateContainerConfig'>;
const scopedOptions = new WeakMap<ConfigStore, (id: NodeId) => Record<string, unknown>>();

function liveOptions(store: ConfigStore, id: NodeId): Record<string, unknown> {
  const read = scopedOptions.get(store);
  return read ? read(id) : strategyOptions(store.getNodeTruth(id)?.container?.config);
}

/** Read each write's config through every enclosing wrapper, including observer edits. */
function forwardConfig<S extends ConfigStore, TState, TInner>(
  store: S,
  parentId: NodeId,
  view: InnerView<TState, TInner>,
): S {
  const write = view.writeOptions;
  if (!write) return store;
  const update: Store['updateContainerConfig'] = (id, patch, opts) =>
    store.updateContainerConfig(
      id,
      id === parentId ? write(patch, liveOptions(store, id)) : patch,
      opts,
    );
  const scoped = new Proxy(store, {
    get(target, key) {
      if (key === 'updateContainerConfig') return update;
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  scopedOptions.set(scoped, (id) => {
    const current = liveOptions(store, id);
    return id === parentId ? (view.options?.(current) ?? current) : current;
  });
  return scoped;
}

/** The originating affordance id, for behavior that follows it across wrappers. */
export function unscopedAffordanceId(id: string): string {
  while (id.startsWith(INNER_PREFIX)) id = id.slice(INNER_PREFIX.length);
  return id;
}

/** Give a forwarded affordance an unambiguous id when a wrapper also handles it. */
export function scopedAffordance(
  affordance: Affordance,
  owns: (id: string) => boolean,
): Affordance {
  return owns(affordance.id) || affordance.id.startsWith(INNER_PREFIX)
    ? { ...affordance, id: INNER_PREFIX + affordance.id }
    : affordance;
}

/** Remap hidden slots through the same item filtering as the inner layout. */
export function innerHidden(
  hidden: HiddenItem[],
  items: LayoutItem[],
  shown: LayoutItem[],
  includes: (item: HiddenItem) => boolean,
): HiddenItem[] {
  const ids = new Set(shown.map((item) => item.id));
  const before = [0];
  for (const item of items) before.push((before.at(-1) ?? 0) + Number(ids.has(item.id)));
  return hidden
    .filter(includes)
    .map((item) => ({ ...item, before: before[item.before] ?? shown.length }));
}

/**
 * Every forwardable hook `inner` has, translated through `view`, except those in
 * `withhold`. A wrapper spreads the result and overrides the hooks it answers in
 * part itself, calling the forwarded one for the rest.
 */
export function forwardInner<TState, TInner>(
  inner: LayoutStrategy<TInner, string, unknown> | undefined,
  view: InnerView<TState, TInner>,
  withhold: readonly ForwardedHook[] = [],
): Hooks<TState> {
  if (!inner) return {};
  const items = (ctx: ViewContext<TState>) => view.items?.(ctx) ?? ctx.items;
  const options = (o: Record<string, unknown>) => view.options?.(o) ?? o;
  const container = (c: Size, o: Record<string, unknown>) => view.container?.(c, o) ?? c;
  const point = (p: Point, ctx: ViewContext<TState> & { container: Size }) =>
    view.point?.(p, ctx) ?? p;
  const event = (e: LayoutEvent, ctx: ViewContext<TState> & { container: Size }) => {
    if (view.event) return view.event(e, ctx);
    const { point: at, rawPoint } = e.payload;
    const pointer = e.layoutPointer;
    const viewport = e.layoutViewport;
    if ((!view.point && !view.viewport) || (!at && !rawPoint && !pointer && !viewport)) return e;
    return {
      ...e,
      payload: {
        ...e.payload,
        ...(at ? { point: point(at, ctx) } : {}),
        ...(rawPoint ? { rawPoint: point(rawPoint, ctx) } : {}),
      },
      ...(pointer ? { layoutPointer: point(pointer, ctx) } : {}),
      ...(viewport
        ? {
            layoutViewport:
              view.viewport?.(viewport, ctx) ?? mapLayoutViewport(viewport, (p) => point(p, ctx)),
          }
        : {}),
    };
  };
  const unwrap = (s: TState) => (view.state ? view.state.inner(s) : (s as unknown as TInner));
  const rewrap = (s: TState, next: TInner) => {
    if (next === unwrap(s)) return s;
    return view.state ? view.state.wrap(s, next) : (next as unknown as TState);
  };
  const owned = (id: string) => view.owns?.(id) ?? false;
  const originalId = (id: string) =>
    view.scopedAffordances && id.startsWith(INNER_PREFIX) ? id.slice(INNER_PREFIX.length) : id;
  const originalEvent = (e: LayoutEvent) => {
    const id = originalId(e.affordanceId);
    return id === e.affordanceId ? e : { ...e, affordanceId: id };
  };
  const inwardAffordance = (
    original: Affordance,
    ctx: ViewContext<TState> & { container: Size },
  ) => {
    const id = originalId(original.id);
    const affordance = id === original.id ? original : { ...original, id };
    return view.affordance ? view.affordance(affordance, ctx) : affordance;
  };
  const has = (hook: ForwardedHook) => inner[hook] !== undefined && !withhold.includes(hook);

  const out: Hooks<TState> = {};
  const { reduce, dispatchAffordance, command, land, depart, canAccept, navigate, cellAt } = inner;

  if (reduce && has('reduce')) {
    out.reduce = (state, e, context) => {
      if (owned(e.affordanceId)) return state;
      const ctx = { ...context, state };
      const affordance = context.affordance && inwardAffordance(context.affordance, ctx);
      return rewrap(
        state,
        reduce.call(inner, unwrap(state), event(originalEvent(e), ctx), {
          container: container(context.container, context.options),
          options: options(context.options),
          items: items(ctx),
          ...(affordance ? { affordance } : {}),
        }),
      );
    };
  }
  if (dispatchAffordance && has('dispatchAffordance')) {
    out.dispatchAffordance = (dctx) => {
      if (owned(dctx.event.affordanceId)) return;
      const state =
        'state' in dctx
          ? dctx.state
          : (dctx.store.getContainerState(dctx.parentId) as TState | undefined);
      const ctx = {
        items: dctx.items,
        options: dctx.options,
        container: dctx.container,
        state,
        affordance: dctx.affordance,
      };
      const affordance = inwardAffordance(dctx.affordance, ctx);
      const shown = items(ctx);
      const { hidden, ...input } = dctx;
      const localHidden = hidden && (view.hidden?.(hidden, ctx, shown) ?? hidden);
      return dispatchAffordance.call(inner, {
        ...input,
        ...(localHidden?.length ? { hidden: localHidden } : {}),
        store: forwardConfig(dctx.store, dctx.parentId, view),
        event: event(originalEvent(dctx.event), ctx),
        affordance,
        container: container(dctx.container, dctx.options),
        options: options(dctx.options),
        items: shown,
        state: state === undefined ? undefined : unwrap(state),
      });
    };
  }
  if (command && has('command')) {
    out.command = (state, cmd, context) =>
      rewrap(
        state,
        command.call(inner, unwrap(state), cmd, {
          container: container(context.container, context.options),
          options: options(context.options),
          items: items({ ...context, state }),
        }),
      );
  }
  if (land && has('land')) {
    out.land = (lctx) => {
      const size = lctx.container ? container(lctx.container, lctx.options) : null;
      const ctx: ViewContext<TState> = {
        items: lctx.items,
        options: lctx.options,
        state: lctx.state,
        ...(lctx.container ? { container: lctx.container } : {}),
      };
      return rewrap(
        lctx.state,
        land.call(inner, {
          ...lctx,
          store: forwardConfig(lctx.store, lctx.parentId, view),
          state: unwrap(lctx.state),
          container: size,
          options: options(lctx.options),
          items: items(ctx),
        }),
      );
    };
  }
  if (depart && has('depart')) {
    out.depart = (id, state) => rewrap(state, depart.call(inner, id, unwrap(state)));
  }
  if (canAccept && has('canAccept')) {
    out.canAccept = (all, o, context) => {
      const state = context?.state;
      return canAccept.call(inner, items({ items: all, options: o, state }), options(o), {
        ...(state !== undefined ? { state: unwrap(state) } : {}),
        ...(context?.sourceId !== undefined ? { sourceId: context.sourceId } : {}),
        ...(context?.reorder !== undefined ? { reorder: context.reorder } : {}),
      });
    };
  }
  if (navigate && has('navigate')) {
    out.navigate = (input) =>
      navigate.call(inner, {
        ...input,
        items: items(input),
        options: options(input.options),
        direction: view.direction?.(input.direction, input.options) ?? input.direction,
      });
  }
  if (cellAt && has('cellAt')) {
    out.cellAt = (input) => {
      const pointer =
        input.pointer && (view.pointer?.(input.pointer, input) ?? point(input.pointer, input));
      const innerOptions = options(input.options);
      const drop = input.options.drop;
      return cellAt.call(inner, {
        ...input,
        items: items(input),
        options:
          drop === undefined || innerOptions === input.options
            ? innerOptions
            : { ...innerOptions, drop },
        container: container(input.container, input.options),
        point: point(input.point, input),
        ...(pointer ? { pointer } : {}),
        state: input.state === undefined ? undefined : unwrap(input.state),
      });
    };
  }

  return out;
}

/** What a wrapper's layout is handed, and what it hands its inner strategy. */
export interface LayoutInput<TState> {
  items: LayoutItem[];
  container: Size;
  state: TState;
  options: Record<string, unknown>;
  preview?: LayoutPreview;
  pointer?: Point;
  hidden?: HiddenItem[];
}

/** How a wrapper's layout runs its inner strategy: `inner.layout`, or the
 *  inner preview's fast path when the wrapper is answering `getDropPreview`. */
export type RunInner<TInner> = (input: LayoutInput<TInner>) => LayoutResult<string>;

/** Project the hidden slots along the same splice as the visible children. */
function hiddenAfterSplice(
  hidden: HiddenItem[],
  from: number,
  to: number,
  visibleCount: number,
  indexed: boolean,
): HiddenItem[] {
  const remaining = visibleCount - Number(from >= 0);
  return hidden.map((item) => {
    let before = item.before - Number(from >= 0 && from < item.before);
    // An interior seam inserts just before its visible anchor. The final
    // indexed seam inserts just after the final visible child.
    if (to < before || (indexed && to === before && to === remaining)) before++;
    return before === item.before ? item : { ...item, before };
  });
}

/**
 * `getDropPreview` for a wrapper whose `layout` is `compose` over `inner`, when
 * `inner` has one. The wrapper's own layout runs unchanged; only its call into
 * `inner` takes the inner fast path, so the answer is reshaped exactly as
 * `layout({ preview })` reshapes it. An inner call whose children do not hold
 * the dragged one — a child the wrapper keeps for itself — runs `inner.layout`.
 */
export function forwardPreview<TState, TInner>(
  inner: LayoutStrategy<TInner, string, unknown> | undefined,
  compose: (input: LayoutInput<TState>, run: RunInner<TInner>) => LayoutResult<string>,
  seed: (items: LayoutItem[], options: Record<string, unknown>) => TState,
): Partial<Pick<LayoutStrategyHooks<TState, string, unknown>, 'getDropPreview'>> {
  const fast = inner?.getDropPreview;
  if (!inner || !fast) return {};
  return {
    getDropPreview(input) {
      const preview: LayoutPreview = {
        insertId: input.insertId,
        cursor: input.cursor,
        ...(input.insertIndex !== undefined ? { insertIndex: input.insertIndex } : {}),
        ...(input.cell ? { cell: input.cell } : {}),
        ...(input.insertItem ? { insertItem: input.insertItem } : {}),
        reorder: input.reorder ?? input.items.some((item) => item.id === input.insertId),
      };
      const current = {
        items: input.items,
        ...(input.hidden ? { hidden: input.hidden } : {}),
        container: input.container,
        state: input.state === undefined ? seed(input.items, input.options) : input.state,
        options: input.options,
        ...(input.pointer ? { pointer: input.pointer } : {}),
      };
      const order = new Map(current.items.map((item, index) => [item.id, index]));
      const incumbentIndex = order.get(preview.insertId);
      const incumbent = incumbentIndex === undefined ? undefined : input.items[incumbentIndex];
      const originalCell = incumbent && placementOf(incumbent).cell;
      const hiddenSlots = new Map(input.hidden?.map((item) => [item.id, item.before]));
      const indexed = input.insertIndex !== undefined;
      const run: RunInner<TInner> = (local) => {
        const { preview } = local;
        const at = preview ? local.items.findIndex((item) => item.id === preview.insertId) : -1;
        if (!preview || at < 0) return inner.layout(local);
        const incoming = preview.reorder === false ? local.items[at] : undefined;
        const items = incoming
          ? local.items.filter((_, index) => index !== at)
          : [...local.items].sort(
              (a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size),
            );
        if (!incoming && (originalCell || preview.cell)) {
          // A fast hook receives the incumbent before the reorder.
          const source = items.findIndex((item) => item.id === preview.insertId);
          const item = items[source];
          if (item)
            items[source] = withPreviewCell(item, (originalCell as LayoutCell | undefined) ?? null);
        }
        // The fast hook has incumbent items, while the fallback layout uses
        // the projected items and their corresponding hidden slots.
        const shown = new Set(items.map((item) => item.id));
        const preceding = [0];
        for (const item of current.items) {
          preceding.push(preceding.at(-1)! + Number(shown.has(item.id)));
        }
        const hidden = local.hidden?.map((item) => ({
          ...item,
          before: preceding[hiddenSlots.get(item.id) ?? -1] ?? item.before,
        }));
        const answer = fast.call(inner, {
          items,
          ...(hidden ? { hidden } : {}),
          container: local.container,
          options: local.options,
          state: local.state,
          insertId: preview.insertId,
          insertIndex: indexed ? at : undefined,
          cursor: preview.cursor,
          ...(incoming ? { insertItem: incoming } : {}),
          ...(preview.cell ? { cell: preview.cell } : {}),
          ...(preview.reorder !== undefined ? { reorder: preview.reorder } : {}),
          ...(local.pointer ? { pointer: local.pointer } : {}),
        });
        if (!answer) return inner.layout(local);
        const { accepted, affordances = [], ...rest } = answer;
        return { ...rest, affordances, isPreview: accepted };
      };
      const items = withPreviewItem(current.items, preview);
      const at = items.findIndex((item) => item.id === preview.insertId);
      const hidden =
        input.hidden && !preview.cell
          ? hiddenAfterSplice(input.hidden, incumbentIndex ?? -1, at, current.items.length, indexed)
          : input.hidden;
      const draftPreview =
        preview.cell && incumbent
          ? { ...preview, originalCell: (originalCell as LayoutCell | undefined) ?? null }
          : preview;
      const draft = compose(
        { ...current, items, ...(hidden ? { hidden } : {}), preview: draftPreview },
        run,
      );
      // When a reordered draft leaves the verdict up to the host, use the
      // canonical projection and its baseline comparison.
      if (draft.isPreview === undefined && preview.reorder) return null;
      const accepted =
        draft.isPreview ?? (preview.reorder === false && draft.placements.has(preview.insertId));
      const result =
        draft.isPreview === false ? compose(current, (input) => inner.layout(input)) : draft;
      trace(
        'layout',
        `preview: ${input.insertId}@${input.insertIndex ?? 'end'} through ${inner.name}`,
      );
      const out: DropPreview = {
        placements: result.placements,
        affordances: result.affordances,
        accepted,
      };
      if (result.unplaced) out.unplaced = result.unplaced;
      if (result.overflow) out.overflow = result.overflow;
      if (result.channels) out.channels = result.channels;
      if (result.channelRects) out.channelRects = result.channelRects;
      if (result.sticky) out.sticky = result.sticky;
      return out;
    },
  };
}
