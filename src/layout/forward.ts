import type {
  Affordance,
  AnyLayoutStrategy,
  HiddenItem,
  LayoutEvent,
  LayoutItem,
  LayoutPreview,
  LayoutStrategy,
  LayoutStrategyHooks,
  Size,
  StateResult,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { LayoutPoint } from '../space.js';
import { aliasStore } from '../store/core.js';
import type { Store } from '../store/index.js';
import {
  carryAffordance,
  carryEvent,
  carryPoint,
  carryRect,
  carryViewport,
  copyWithLazyBounds,
  type FrameSpec,
  inward,
  outward,
} from './frame-fields.js';
import {
  type GeometryHooks,
  GRID_CELLS,
  GRID_TRACK_PROPOSAL,
  STRIP_PROPOSALS,
} from './geometry-hooks.js';
import { forwardDropConfig } from './inner-config.js';

type Direction = 'left' | 'right' | 'up' | 'down';

type LayoutViewport = NonNullable<LayoutEvent['layoutViewport']>;

export function mapLayoutViewport(
  { x, y, w, h }: LayoutViewport,
  point: (p: LayoutPoint) => LayoutPoint,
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
  /** The outgoing child when the wrapper is serving renameChild. */
  renaming?: string;
  items: LayoutItem[];
  options: Record<string, unknown>;
  container?: Size;
  state?: TState | undefined;
  affordance?: Affordance;
  pointer?: LayoutPoint | undefined;
  hidden?: HiddenItem[];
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
  /** The inner strategy's config as stored, which writes merge into. Absent when
   *  `options` adds nothing a write could save. */
  storedOptions?(options: Record<string, unknown>): Record<string, unknown>;
  /** Rewrites an inner config patch into the wrapper's config. */
  writeOptions?(patch: unknown, options: Record<string, unknown>): unknown;
  /** The area the inner strategy lays out in. */
  container?(container: Size, options: Record<string, unknown>): Size;
  /** The wrapper's frame around the inner strategy's, for a wrapper that flips or insets it.
   *  Points, events, and affordances are carried through it, so it stands in for the four below. */
  frame?(options: Record<string, unknown>, container: Size): FrameSpec;
  /** A point in the wrapper's frame, in the inner strategy's. */
  point?(point: LayoutPoint, ctx: ViewContext<TState> & { container: Size }): LayoutPoint;
  viewport?(
    viewport: LayoutViewport,
    ctx: ViewContext<TState> & { container: Size },
  ): LayoutViewport;
  /** Convert a hover point independently when hit-testing uses drawn geometry. */
  pointer?(point: LayoutPoint, ctx: ViewContext<TState>): LayoutPoint | undefined;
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
 *  about the wrapper's own output, so each wrapper writes its own. */
export const FORWARDED_HOOKS = [
  'reduce',
  'dispatchAffordance',
  'command',
  'land',
  'depart',
  'renameChild',
  'canAccept',
  'navigate',
  'cellAt',
] as const;
export type ForwardedHook = (typeof FORWARDED_HOOKS)[number];

type Hooks<TState> = GeometryHooks<TState> &
  Partial<Pick<LayoutStrategyHooks<TState, string, unknown>, ForwardedHook | 'arranges'>>;

const INNER_PREFIX = 'inner:';

type ConfigStore = Pick<Store, 'truth' | 'updateContainerConfig'>;
const scopedOptions = new WeakMap<ConfigStore, (id: NodeId) => Record<string, unknown>>();

function liveOptions(store: ConfigStore, id: NodeId): Record<string, unknown> {
  const read = scopedOptions.get(store);
  return read ? read(id) : strategyOptions(store.truth.getNode(id)?.container?.config);
}

function storedInner<TState, TInner>(
  view: InnerView<TState, TInner>,
  options: Record<string, unknown>,
): Record<string, unknown> {
  return (view.storedOptions ?? view.options)?.(options) ?? options;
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
  aliasStore(scoped, store);
  scopedOptions.set(scoped, (id) => {
    const current = liveOptions(store, id);
    return id === parentId ? storedInner(view, current) : current;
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
  if (!owns(affordance.id) && !affordance.id.startsWith(INNER_PREFIX)) return affordance;
  const copy = copyWithLazyBounds(affordance);
  copy.id = INNER_PREFIX + affordance.id;
  return copy;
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

/** Read a nested state slot after a reset, using the current inner row. */
export function innerStateFor<TInner>(
  inner: Pick<LayoutStrategyHooks<TInner, string, unknown>, 'initialState'> | undefined,
  state: TInner | undefined,
  items: LayoutItem[],
  options: Record<string, unknown>,
): TInner {
  return (state === undefined ? inner?.initialState?.(items, options) : state) as TInner;
}

/**
 * Every forwardable hook `inner` has, translated through `view`, except those in
 * `withhold`, and how `inner` arranges its children. A wrapper spreads the result and overrides the hooks it answers in
 * part itself, calling the forwarded one for the rest.
 */
export function forwardInner<TState, TInner>(
  inner: AnyLayoutStrategy<TInner> | undefined,
  view: InnerView<TState, TInner>,
  withhold: readonly ForwardedHook[] = [],
): Hooks<TState> {
  if (!inner) return {};
  const items = (ctx: ViewContext<TState>) => view.items?.(ctx) ?? ctx.items;
  const options = (o: Record<string, unknown>) => view.options?.(o) ?? o;
  const container = (c: Size, o: Record<string, unknown>) => view.container?.(c, o) ?? c;
  const frame = (ctx: ViewContext<TState> & { container: Size }) =>
    view.frame && inward(view.frame(ctx.options, ctx.container));
  const point = (p: LayoutPoint, ctx: ViewContext<TState> & { container: Size }) => {
    const into = frame(ctx);
    return into ? carryPoint(p, into) : (view.point?.(p, ctx) ?? p);
  };
  const hover = (p: LayoutPoint | undefined, ctx: ViewContext<TState>) =>
    p &&
    (view.pointer
      ? view.pointer(p, ctx)
      : ctx.container
        ? point(p, { ...ctx, container: ctx.container })
        : p);
  const event = (e: LayoutEvent, ctx: ViewContext<TState> & { container: Size }) => {
    const into = frame(ctx);
    if (into) return carryEvent(e, into);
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
  const readState = (
    state: TState | undefined,
    shown: LayoutItem[],
    localOptions: Record<string, unknown>,
  ) => {
    const saved = state === undefined ? undefined : unwrap(state);
    return (view.state ? innerStateFor(inner, saved, shown, localOptions) : saved) as TInner;
  };
  // A wrapper preserves its own state type when it carries an inner result out.
  const rewrap = (s: TState, next: TInner): StateResult<TState> =>
    (next === unwrap(s) ? s : view.state ? view.state.wrap(s, next) : next) as StateResult<TState>;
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
    const affordance = id === original.id ? original : copyWithLazyBounds(original);
    if (affordance !== original) affordance.id = id;
    const into = frame(ctx);
    if (into) return carryAffordance(affordance, into);
    return view.affordance ? view.affordance(affordance, ctx) : affordance;
  };
  const has = (hook: ForwardedHook) => inner[hook] !== undefined && !withhold.includes(hook);

  const out: Hooks<TState> = inner.arranges ? { arranges: inner.arranges } : {};
  const { reduce, dispatchAffordance, command, land, depart, renameChild } = inner;
  const { canAccept, navigate, cellAt } = inner;

  const geometry: GeometryHooks<TInner> = inner as LayoutStrategy<TInner, string> &
    GeometryHooks<TInner>;
  const cells = geometry[GRID_CELLS];
  if (cells) {
    out[GRID_CELLS] = (input) => {
      const shown = items(input);
      const localOptions = options(input.options);
      const local = cells.call(inner, {
        items: shown,
        options: localOptions,
        container: container(input.container, input.options),
        state: readState(input.state, shown, localOptions),
      });
      const to = view.frame && outward(view.frame(input.options, input.container));
      return local && to
        ? { ...local, at: (col, row) => carryRect(local.at(col, row), to) }
        : local;
    };
  }
  const trackProposal = geometry[GRID_TRACK_PROPOSAL];
  if (trackProposal && has('dispatchAffordance')) {
    out[GRID_TRACK_PROPOSAL] = (input) => {
      if (owned(input.event.affordanceId)) return;
      const ctx = { ...input, pointer: input.event.layoutPointer };
      const shown = items(ctx);
      const hidden = input.hidden && (view.hidden?.(input.hidden, ctx, shown) ?? input.hidden);
      const localOptions = options(input.options);
      const patch = trackProposal.call(inner, {
        affordance: inwardAffordance(input.affordance, ctx),
        event: event(originalEvent(input.event), ctx),
        items: shown,
        options: localOptions,
        container: container(input.container, input.options),
        state: readState(input.state, shown, localOptions),
        ...(hidden?.length ? { hidden } : {}),
      });
      if (patch)
        return (view.writeOptions?.(patch, input.options) ?? patch) as Record<string, unknown>;
    };
  }
  const innerDispatch = (
    input: Parameters<NonNullable<GeometryHooks<TState>[typeof STRIP_PROPOSALS]>>[0],
    state: TState | undefined,
  ) => {
    const ctx = {
      items: input.items,
      options: input.options,
      container: input.container,
      state,
      affordance: input.affordance,
      ...(input.event.layoutPointer ? { pointer: input.event.layoutPointer } : {}),
      ...(input.hidden ? { hidden: input.hidden } : {}),
    };
    const affordance = inwardAffordance(input.affordance, ctx);
    const shown = items(ctx);
    const localOptions = options(input.options);
    const hidden = input.hidden && (view.hidden?.(input.hidden, ctx, shown) ?? input.hidden);
    return {
      event: event(originalEvent(input.event), ctx),
      affordance,
      container: container(input.container, input.options),
      options: localOptions,
      items: shown,
      state: readState(state, shown, localOptions),
      ...(hidden?.length ? { hidden } : {}),
    };
  };
  const proposals = geometry[STRIP_PROPOSALS];
  if (proposals && has('dispatchAffordance')) {
    out[STRIP_PROPOSALS] = (input) => {
      if (owned(input.event.affordanceId)) return;
      return proposals.call(inner, innerDispatch(input, input.state));
    };
  }

  if (reduce && has('reduce')) {
    out.reduce = (state, e, context) => {
      if (owned(e.affordanceId)) return state as StateResult<TState>;
      const ctx = { ...context, state, ...(e.layoutPointer ? { pointer: e.layoutPointer } : {}) };
      const shown = items(ctx);
      const hidden =
        context.hidden && (view.hidden?.(context.hidden, ctx, shown) ?? context.hidden);
      const localOptions = options(context.options);
      const affordance = context.affordance && inwardAffordance(context.affordance, ctx);
      return rewrap(
        state,
        reduce.call(inner, readState(state, shown, localOptions), event(originalEvent(e), ctx), {
          container: container(context.container, context.options),
          options: localOptions,
          items: shown,
          ...(hidden?.length ? { hidden } : {}),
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
          : (dctx.store.truth.getContainerState(dctx.parentId) as TState | undefined);
      return dispatchAffordance.call(inner, {
        ...innerDispatch(dctx, state),
        store: forwardConfig(dctx.store, dctx.parentId, view),
        parentId: dctx.parentId,
      });
    };
  }
  if (command && has('command')) {
    out.command = (state, cmd, context) => {
      const ctx = { ...context, state };
      const shown = items(ctx);
      const hidden =
        context.hidden && (view.hidden?.(context.hidden, ctx, shown) ?? context.hidden);
      const pointer = hover(context.pointer, ctx);
      const localOptions = options(context.options);
      return rewrap(
        state,
        command.call(inner, readState(state, shown, localOptions), cmd, {
          container: container(context.container, context.options),
          options: localOptions,
          items: shown,
          ...(pointer ? { pointer } : {}),
          ...(hidden?.length ? { hidden } : {}),
        }),
      );
    };
  }
  if (land && has('land')) {
    out.land = (lctx) => {
      const { container: outerSize, pointer, hidden, ...input } = lctx;
      const ctx = {
        ...input,
        ...(outerSize ? { container: outerSize } : {}),
        ...(pointer ? { pointer } : {}),
        ...(hidden ? { hidden } : {}),
      };
      const shown = items(ctx);
      const localHidden = hidden && (view.hidden?.(hidden, ctx, shown) ?? hidden);
      const localPointer = hover(pointer, ctx);
      const localOptions = options(lctx.options);
      return rewrap(
        lctx.state,
        land.call(inner, {
          ...input,
          store: forwardConfig(lctx.store, lctx.parentId, view),
          state: readState(lctx.state, shown, localOptions),
          container: outerSize ? container(outerSize, lctx.options) : null,
          options: localOptions,
          items: shown,
          ...(localPointer ? { pointer: localPointer } : {}),
          ...(localHidden?.length ? { hidden: localHidden } : {}),
        }),
      );
    };
  }
  if (depart && has('depart')) {
    out.depart = (id, state, context) => {
      if (!context) return rewrap(state, depart.call(inner, id, unwrap(state)));
      const ctx = { ...context, state };
      const shown = items(ctx);
      const hidden =
        context.hidden && (view.hidden?.(context.hidden, ctx, shown) ?? context.hidden);
      const pointer = hover(context.pointer, ctx);
      const localOptions = options(context.options);
      const area = context.layoutViewport;
      const into = area && frame(ctx);
      const layoutViewport =
        area &&
        (into
          ? carryViewport(area, into)
          : (view.viewport?.(area, ctx) ??
            (view.point ? mapLayoutViewport(area, (p) => point(p, ctx)) : area)));
      return rewrap(
        state,
        depart.call(inner, id, readState(state, shown, localOptions), {
          items: shown,
          options: localOptions,
          container: container(context.container, context.options),
          ...(pointer ? { pointer } : {}),
          ...(layoutViewport ? { layoutViewport } : {}),
          ...(hidden?.length ? { hidden } : {}),
        }),
      );
    };
  }
  if (renameChild && has('renameChild')) {
    out.renameChild = (input) => {
      const { hidden, ...rest } = input;
      const ctx = { ...input, renaming: input.from };
      const shown = items(ctx);
      const localHidden = hidden && (view.hidden?.(hidden, ctx, shown) ?? hidden);
      const localOptions = storedInner(view, input.options);
      const renamed = renameChild.call(inner, {
        ...rest,
        items: shown,
        ...(localHidden?.length ? { hidden: localHidden } : {}),
        // A rename answers with a config patch, so it reads what is stored.
        options: localOptions,
        state: readState(input.state, shown, localOptions),
      });
      const { options: patch, placement } = renamed;
      return {
        // Present but undefined, it resets the inner strategy's state.
        ...('state' in renamed ? { state: rewrap(input.state, renamed.state as TInner) } : {}),
        ...(placement && { placement }),
        ...(patch && {
          options: (view.writeOptions?.(patch, input.options) ?? patch) as Record<string, unknown>,
        }),
      };
    };
  }
  if (canAccept && has('canAccept')) {
    out.canAccept = (all, o, context) => {
      const state = context?.state;
      const shown = items({ items: all, options: o, state });
      const localOptions = options(o);
      return canAccept.call(
        inner,
        shown,
        localOptions,
        context && {
          ...(state !== undefined ? { state: readState(state, shown, localOptions) } : {}),
          ...(context.sourceId !== undefined ? { sourceId: context.sourceId } : {}),
          ...(context.reorder !== undefined ? { reorder: context.reorder } : {}),
        },
      );
    };
  }
  if (navigate && has('navigate')) {
    out.navigate = (input) => {
      const { hidden, pointer: outerPointer, ...rest } = input;
      const shown = items(input);
      const localHidden = hidden && (view.hidden?.(hidden, input, shown) ?? hidden);
      const pointer = hover(outerPointer, input);
      const localOptions = options(input.options);
      return navigate.call(inner, {
        ...rest,
        items: shown,
        ...(localHidden?.length ? { hidden: localHidden } : {}),
        options: localOptions,
        direction: view.direction?.(input.direction, input.options) ?? input.direction,
        ...(input.container ? { container: container(input.container, input.options) } : {}),
        ...(pointer ? { pointer } : {}),
        state: readState(input.state, shown, localOptions),
      });
    };
  }
  if (cellAt && has('cellAt')) {
    out.cellAt = (input) => {
      const { hidden, pointer: outerPointer, ...rest } = input;
      const shown = items(input);
      const localHidden = hidden && (view.hidden?.(hidden, input, shown) ?? hidden);
      const pointer = hover(outerPointer, input);
      const localOptions = forwardDropConfig(input.options, options(input.options));
      return cellAt.call(inner, {
        ...rest,
        items: shown,
        ...(localHidden?.length ? { hidden: localHidden } : {}),
        options: localOptions,
        container: container(input.container, input.options),
        point: point(input.point, input),
        ...(pointer ? { pointer } : {}),
        state: readState(input.state, shown, localOptions),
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
  pointer?: LayoutPoint;
  hidden?: HiddenItem[];
}
