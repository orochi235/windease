import type { LayoutItem, LayoutResult, LayoutStrategy } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { RAISE_MODES } from '../../policies.js';
import { trace } from '../../trace.js';
import { booleanOrList, listOf } from '../config-check.js';
import {
  DESKTOP_CONTROLS,
  DESKTOP_CONTROLS_SIDE,
  parseControl,
  withControlConflicts,
} from '../desktop-controls.js';
import { FLOAT_DRAWN_SIZE, type SizedFloatHook } from '../floating.js';
import { forwardInner, innerHidden } from '../forward.js';
import { carryPoint, inward } from '../frame-fields.js';
import {
  compositeSpec,
  innerConfig,
  innerConfigPatch,
  withInnerStrategy,
} from '../inner-config.js';
import { itemSize } from '../item-place.js';
import { placementOf, withPlacement } from '../placement-of.js';
import {
  DESKTOP_CLAMP,
  DESKTOP_DRAG,
  DESKTOP_ICON_FROM,
  DESKTOP_MINIMIZE,
  DESKTOP_OVERFLOW,
  type DesktopState,
  desktopInnerOptions,
  isOwnAffordance,
} from './config.js';
import { type DesktopGeometry, dispatchDesktop, holdMinimizedWindows } from './dispatch.js';
import { composeDesktop, desktopGeometry } from './layout.js';
import { mirrorAxes, mirrorFrame, OPPOSITE } from './mirror.js';
import { isIcon, layers, projectedIcons, projectIcon, windowHeight, windowSize } from './place.js';
import { EDGES } from './resize.js';
import { DESKTOP_SHADES, type DesktopShades } from './shades.js';

const DESKTOP_LAYOUT = Symbol('desktopLayout');

/** Recognize a desktop under any name, including a copy made by spreading one. */
export function hasDesktopLayout(strategy: object): boolean {
  return DESKTOP_LAYOUT in strategy;
}

/** Read the shades from the selected result, indexed by the desktop that drew them. */
export function desktopShades(result: LayoutResult<string>) {
  return (result as DesktopShades)[DESKTOP_SHADES];
}

export function desktopMark(strategy: object): object {
  return (strategy as { [DESKTOP_LAYOUT]: object })[DESKTOP_LAYOUT];
}

/**
 * Lays windows out the way a desktop does: each at the `x` / `y` its placement
 * carries, overlapping freely, stacked by `placement.rank` with ties in
 * item order, and shaded or iconified when
 * `minimized`. Items marked `icon` are tiled underneath by `inner`.
 *
 * With `drag` enabled, the strategy emits title-band handles whose dispatch
 * proposes the new placement `x` and `y`. Raising a window changes its
 * paint rank and preserves its cascade position.
 * @group Strategies
 */
export function desktopStrategy<TInner>(
  inner?: LayoutStrategy<TInner, string, unknown>,
): LayoutStrategy<DesktopState<TInner | undefined>, string> {
  const hasInner = inner !== undefined;
  const clearsMinimized = (
    placement: LayoutItem['placement'],
    options: Record<string, unknown>,
    incoming: boolean,
  ) => incoming || isIcon(placement, options, hasInner);
  const iconsOf = (items: LayoutItem[], options: Record<string, unknown>) =>
    layers(items, options, hasInner).icons;
  const fwd = forwardInner<DesktopState<TInner | undefined>, TInner>(inner, {
    items: ({ items, options }) => iconsOf(items, options),
    hidden: (hidden, { items, options }, shown) =>
      innerHidden(hidden, items, shown, (item) => isIcon(item.placement, options, hasInner)),
    options: desktopInnerOptions,
    storedOptions: (options) => innerConfig(options, true),
    writeOptions: (patch, options) => innerConfigPatch(patch, options, true),
    owns: isOwnAffordance,
    scopedAffordances: true,
    frame: mirrorFrame,
    direction: (d, o) => {
      const mirror = mirrorAxes(o);
      const across = d === 'left' || d === 'right' ? mirror.x : mirror.y;
      return across ? OPPOSITE[d] : d;
    },
    state: { inner: (s) => s.inner as TInner, wrap: (s, next) => ({ ...s, inner: next }) },
  });
  const initialState = (
    items: LayoutItem[],
    options?: Record<string, unknown>,
  ): DesktopState<TInner | undefined> => {
    const icons = layers(items, options, hasInner).icons;
    return { inner: inner?.initialState?.(icons, desktopInnerOptions(options)) };
  };

  // A copy made by spreading carries it too, and lays out the same way.
  const mark = {};
  const strategy: LayoutStrategy<DesktopState<TInner | undefined>, string> & {
    [DESKTOP_LAYOUT]: object;
    float: SizedFloatHook<DesktopState<TInner | undefined>>;
  } = {
    [DESKTOP_LAYOUT]: mark,
    name: inner ? `desktop(${inner.name})` : 'desktop',

    ...withControlConflicts(
      compositeSpec(
        {
          minimize: DESKTOP_MINIMIZE,
          shadeHeight: 'number',
          iconWidth: 'number',
          iconHeight: 'number',
          cascade: 'number',
          raise: RAISE_MODES,
          drag: DESKTOP_DRAG,
          handleSize: 'number',
          clamp: DESKTOP_CLAMP,
          overflowMode: DESKTOP_OVERFLOW,
          minimizable: 'boolean',
          controls: listOf(DESKTOP_CONTROLS),
          controlsSide: DESKTOP_CONTROLS_SIDE,
          resizable: booleanOrList(EDGES),
          edgeSize: 'number',
          iconFrom: DESKTOP_ICON_FROM,
          wrap: 'boolean',
        },
        inner,
      ),
    ),

    initialState,

    layout: (input) => composeDesktop(inner, input, mark),

    ...fwd,

    dispatchAffordance(ctx) {
      const geometry: DesktopGeometry = (changes, held) => {
        const { options, container, hidden } = ctx;
        const control = parseControl(ctx.event.affordanceId)?.control;
        const needsTruth =
          changes !== undefined ||
          control === 'depth' ||
          control === 'minimize' ||
          ctx.event.kind === 'drag' ||
          !isOwnAffordance(ctx.event.affordanceId);
        const patches = new Map<string, Record<string, unknown>>();
        for (const { id, patch } of changes ?? [])
          patches.set(id, { ...patches.get(id), ...patch });
        const truthOrder = needsTruth
          ? ctx.store.truth.getNode(ctx.parentId)?.container?.childOrder
          : undefined;
        const byId = truthOrder ? new Map(ctx.items.map((item) => [item.id, item])) : undefined;
        const ordered =
          truthOrder && byId ? truthOrder.flatMap((id) => byId.get(id) ?? []) : ctx.items;
        const items = needsTruth
          ? ordered.map((item) => {
              const id = asNodeId(item.id);
              const membership = ctx.store.truth.getNode(id)?.membership;
              if (membership?.parentId !== ctx.parentId) return item;
              const placement = membership.placement;
              const current = { ...item, placement };
              const patch = patches.get(id);
              const position = held?.get(id);
              const updated =
                patch || position ? withPlacement(current, { ...patch, ...position }) : current;
              return projectedIcons.has(item) && item.natural
                ? projectIcon(item, item.natural, updated.placement)
                : updated;
            })
          : ordered;
        const state = ctx.state ?? initialState(items, options);
        const pointer = ctx.event.layoutPointer;
        return desktopGeometry(inner, {
          items,
          options,
          container,
          state,
          ...(hidden ? { hidden } : {}),
          ...(pointer ? { pointer } : {}),
        });
      };
      if (!isOwnAffordance(ctx.event.affordanceId)) {
        return holdMinimizedWindows(ctx, geometry, fwd.dispatchAffordance?.(ctx));
      }
      return dispatchDesktop(ctx, geometry);
    },

    float: {
      keys: ['x', 'y'],
      [FLOAT_DRAWN_SIZE](item, options, override, incoming) {
        const size = override ?? itemSize(item);
        if (!size || !options) return size;
        const placement = placementOf(item);
        const shaded =
          placement.minimized === true && !clearsMinimized(placement, options, incoming ?? false);
        return { w: size.w, h: windowHeight(size.h, shaded, options) };
      },
      floats: (item, options) => !isIcon(item.placement, options, hasInner),
      hasImplicitPosition(item, options) {
        const placement = placementOf(item);
        return (
          !isIcon(placement, options, hasInner) &&
          (!Number.isFinite(placement.x) || !Number.isFinite(placement.y))
        );
      },
      place: ({ at, incoming, incumbent, options }) => {
        const current = (incoming ?? incumbent)?.placement;
        return {
          placement: {
            x: at.x,
            y: at.y,
            ...(current?.icon === true ? { icon: undefined } : {}),
            ...(current?.minimized === true && clearsMinimized(current, options, !!incoming)
              ? { minimized: undefined }
              : {}),
          },
        };
      },
    },
  };

  const { land, canAccept, cellAt, navigate } = fwd;
  if (land) {
    strategy.land = (ctx) => {
      const ids = ctx.ids.filter((id) => {
        const placement = ctx.store.truth.getNode(id)?.membership?.placement;
        return isIcon(placement, ctx.options, hasInner);
      });
      return ids.length > 0 ? land({ ...ctx, ids }) : ctx.state;
    };
  }
  strategy.canAccept = (items, options, context) => {
    const source = items.find((item) => item.id === context?.sourceId);
    if (!source) return canAccept?.(items, options, context) ?? true;
    if (!isIcon(source.placement, options, hasInner)) {
      if (context?.reorder || windowSize(source, { w: 1, h: 1 })) return true;
      trace('layout', `desktop: ${source.id} refused without a usable window size`);
      return false;
    }
    if (!hasInner) return context?.reorder === true;
    if (context?.reorder && source.placement?.icon !== true) return true;
    return canAccept?.(items, options, context) ?? true;
  };
  if (cellAt) {
    strategy.cellAt = (input) => {
      const source = input.insertItem ?? input.items.find((item) => item.id === input.sourceId);
      if (source && !isIcon(source.placement, input.options, hasInner)) return null;
      const insertItem =
        input.insertItem && layers([input.insertItem], input.options, hasInner).icons[0];
      return cellAt(insertItem ? { ...input, insertItem } : input);
    };
  }
  if (navigate) {
    strategy.navigate = (input) => {
      const { items, from, options, container, state, pointer, hidden } = input;
      const source = items.find((item) => item.id === from);
      if (!source || !isIcon(source.placement, options, hasInner)) return undefined;
      if (source.placement?.icon !== true && container) {
        const resolved = desktopGeometry(inner, {
          items,
          options,
          container,
          state: state ?? initialState(items, options),
          ...(hidden?.length ? { hidden } : {}),
          ...(pointer ? { pointer } : {}),
        });
        if (resolved.shaded.has(from)) return undefined;
      }
      return navigate(input);
    };
  }
  return withInnerStrategy(
    strategy,
    inner,
    'flat',
    iconsOf,
    undefined,
    (pointer, { options, container }) =>
      pointer && container ? carryPoint(pointer, inward(mirrorFrame(options, container))) : pointer,
  );
}
