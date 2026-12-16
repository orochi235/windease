import type {
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  StatefulLayoutStrategy,
} from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { RAISE_MODES } from '../../policies.js';
import { booleanOrList, listOf } from '../config-check.js';
import {
  DESKTOP_CONTROLS,
  DESKTOP_CONTROLS_SIDE,
  parseControl,
  withControlConflicts,
} from '../desktop-controls.js';
import {
  forwardInner,
  forwardPreview,
  innerHidden,
  type LayoutInput,
  type RunInner,
} from '../forward.js';
import {
  compositeSpec,
  innerConfig,
  innerConfigPatch,
  withInnerStrategy,
} from '../inner-config.js';
import { placementOf, withPlacement } from '../placement-of.js';
import {
  DESKTOP_CLAMP,
  DESKTOP_DRAG,
  DESKTOP_ICON_FROM,
  DESKTOP_MINIMIZE,
  DESKTOP_OVERFLOW,
  type DesktopConfig,
  type DesktopState,
  isOwnAffordance,
} from './config.js';
import { dispatchDesktop } from './dispatch.js';
import { composeDesktop, desktopGeometry } from './layout.js';
import { flipAffordance, flipEvent, flipPoint, mirrorOf, OPPOSITE } from './mirror.js';
import { isIcon, layers } from './place.js';
import { EDGES } from './resize.js';

/**
 * Lays windows out the way a desktop does: each at the `x` / `y` its placement
 * carries, overlapping freely, stacked in item order — later is nearer, `z`
 * counting up above the icon layer — and shaded or iconified when
 * `minimized`. Items marked `icon` are tiled underneath by `inner`.
 *
 * With `drag` enabled, the strategy emits title-band handles whose dispatch
 * proposes the new placement `x` and `y`. Raising a window moves it to the
 * end of `childOrder`.
 * @group Strategies
 */
export function desktopStrategy<TInner>(
  inner?: LayoutStrategy<TInner, string, unknown>,
): StatefulLayoutStrategy<DesktopState<TInner | undefined>, string> {
  const hasInner = inner !== undefined;
  const iconsOf = (items: LayoutItem[], options: Record<string, unknown>) =>
    layers(items, options, hasInner).icons;
  const fwd = forwardInner<DesktopState<TInner | undefined>, TInner>(inner, {
    items: ({ items, options }) => iconsOf(items, options),
    hidden: (hidden, { items, options }, shown) =>
      innerHidden(hidden, items, shown, (item) => isIcon(item.placement, options)),
    options: (o) => innerConfig(o, true),
    writeOptions: (patch, options) => innerConfigPatch(patch, options, true),
    owns: isOwnAffordance,
    scopedAffordances: true,
    point: (p, { options, container }) => flipPoint(p, mirrorOf(options), container),
    event: (e, { options, container }) => flipEvent(e, mirrorOf(options), container),
    affordance: (a, { options, container }) => flipAffordance(a, mirrorOf(options), container),
    direction: (d, o) => {
      const mirror = mirrorOf(o);
      const across = d === 'left' || d === 'right' ? mirror?.x : mirror?.y;
      return across ? OPPOSITE[d] : d;
    },
    state: { inner: (s) => s.inner as TInner, wrap: (s, next) => ({ ...s, inner: next }) },
  });
  const initialState = (
    items: LayoutItem[],
    options?: Record<string, unknown>,
  ): DesktopState<TInner | undefined> => {
    const icons = layers(items, options, hasInner).icons;
    return { inner: inner?.initialState?.(icons, innerConfig(options, true)) };
  };

  const compose = (
    input: LayoutInput<DesktopState<TInner | undefined>>,
    run: RunInner<TInner>,
  ): LayoutResult<string> => composeDesktop(inner, input, run);

  const strategy: StatefulLayoutStrategy<DesktopState<TInner | undefined>, string> = {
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
          overflow: DESKTOP_OVERFLOW,
          minimizable: 'boolean',
          controls: listOf(DESKTOP_CONTROLS),
          controlsSide: DESKTOP_CONTROLS_SIDE,
          resizable: booleanOrList(EDGES),
          resize: 'boolean',
          edgeSize: 'number',
          iconFrom: DESKTOP_ICON_FROM,
          wrap: 'boolean',
        },
        inner,
      ),
    ),

    initialState,

    layout: (input) => compose(input, (i) => inner!.layout(i)),

    ...forwardPreview(inner, compose, initialState),

    ...fwd,

    dispatchAffordance(ctx) {
      if (!isOwnAffordance(ctx.event.affordanceId)) {
        return fwd.dispatchAffordance?.(ctx);
      }
      return dispatchDesktop(ctx, (change, held) => {
        const { options, container, hidden } = ctx;
        const control = parseControl(ctx.event.affordanceId)?.control;
        const needsTruth =
          control === 'depth' || control === 'minimize' || ctx.event.kind === 'drag';
        const truthOrder = needsTruth
          ? ctx.store.getNodeTruth(ctx.parentId)?.container?.childOrder
          : undefined;
        const byId = truthOrder ? new Map(ctx.items.map((item) => [item.id, item])) : undefined;
        const ordered =
          truthOrder && byId ? truthOrder.flatMap((id) => byId.get(id) ?? []) : ctx.items;
        const items = needsTruth
          ? ordered.map((item) => {
              const id = asNodeId(item.id);
              const membership = ctx.store.getNodeTruth(id)?.membership;
              if (membership?.parentId !== ctx.parentId) return item;
              const placement = membership.placement;
              const current = { ...item, placement, meta: placement };
              const position = held?.get(id);
              return change?.id === id || position
                ? withPlacement(current, {
                    ...(change?.id === id ? change.patch : {}),
                    ...position,
                  })
                : current;
            })
          : ordered;
        const state = ctx.state ?? initialState(items, options);
        const pointer = ctx.event.layoutPointer;
        return desktopGeometry(
          inner,
          {
            items,
            options,
            container,
            state,
            ...(hidden ? { hidden } : {}),
            ...(pointer ? { pointer } : {}),
          },
          (input) => inner!.layout(input),
        );
      });
    },

    float: {
      keys: ['x', 'y'],
      hasImplicitPosition(item, options) {
        const placement = placementOf(item);
        return (
          !isIcon(placement, options as DesktopConfig) &&
          (!Number.isFinite(placement.x) || !Number.isFinite(placement.y))
        );
      },
      place: ({ at }) => ({ placement: { x: at.x, y: at.y } }),
    },
  };

  const { land, canAccept, cellAt } = fwd;
  if (land) {
    strategy.land = (ctx) => {
      const ids = ctx.ids.filter((id) => {
        const placement = ctx.store.getNodeTruth(id)?.membership?.placement;
        return isIcon(placement, ctx.options as DesktopConfig);
      });
      return ids.length > 0 ? land({ ...ctx, ids }) : ctx.state;
    };
  }
  if (canAccept) {
    strategy.canAccept = (items, options, context) => {
      const source = items.find((item) => item.id === context?.sourceId);
      if (source && !isIcon(placementOf(source), options as DesktopConfig)) return true;
      return canAccept(items, options, context);
    };
  }
  if (cellAt) {
    strategy.cellAt = (input) => {
      const source = input.insertItem ?? input.items.find((item) => item.id === input.sourceId);
      if (source && !isIcon(placementOf(source), input.options as DesktopConfig)) return undefined;
      const insertItem =
        input.insertItem && layers([input.insertItem], input.options, hasInner).icons[0];
      return cellAt(insertItem ? { ...input, insertItem } : input);
    };
  }
  return withInnerStrategy(strategy, inner, 'flat', iconsOf);
}
