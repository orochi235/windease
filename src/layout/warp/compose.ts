/** `warp`: a strategy and its passes composed into one strategy. */

import { WindeaseError } from '../../errors.js';
import type {
  Affordance,
  HiddenItem,
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  LayoutStrategyHooks,
  Overflow,
  PlacedRect,
  Rect,
  Size,
} from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import { isTraceEnabled, trace } from '../../trace.js';
import { inheritSharedFlatFields } from '../config-check.js';
import {
  FLOAT_DRAWN_SIZE,
  FLOAT_FILL_PANES,
  FLOAT_FILL_TARGET,
  FLOATING_DRAG_PREFIX,
  type FloatDragAffordance,
  sizeOf as floatingSize,
  type SizedFloatHook,
} from '../floating.js';
import { copyWithLazyBounds, recordFlatPlacements } from '../frame-fields.js';

export { unwarpedPlacement } from '../frame-fields.js';

import {
  forwardInner,
  type LayoutInput,
  mapLayoutViewport,
  unscopedAffordanceId,
} from '../forward.js';
import {
  type GeometryHooks,
  GRID_CELLS,
  GRID_TRACK_PROPOSAL,
  STRIP_PROPOSALS,
} from '../geometry-hooks.js';
import { parseTrackSeam } from '../grid/seams.js';
import { type CrossSizeAxis, combineCrossSizeAxes, withInnerStrategy } from '../inner-config.js';
import { itemSize } from '../item-place.js';
import { withPlacement } from '../placement-of.js';
import { stuckRect } from '../sticky.js';
import {
  invertEvent,
  invertFloatPoint,
  invertPoint,
  pointersFor,
  WARPED_AFFORDANCE,
  type WarpedAffordance,
  type WarpFrames,
} from './invert.js';
import { passChannelCollisions, splitGridSeams } from './map-result.js';
import {
  desktopResizeEdge,
  FLAT_TRACK_SEAM,
  INVERT_FLOAT_GRAB,
  type Pass,
  type PassArgs,
  SPLIT_GRID_SEAMS,
  SWELL_AXIS,
  SWELL_SPLIT_AXIS,
  type SwellPass,
  seamCenter,
  type TiltPass,
  type TrackBand,
} from './pass.js';

interface ContentPass {
  pass: Pass;
  args: PassArgs;
}

const WARP_CONTENT = Symbol('warpContent');
interface WarpContent extends LayoutResult<string> {
  [WARP_CONTENT]?: {
    base: LayoutResult<string>;
    /** The passes that deform content, each with the arguments it ran with. */
    chain: readonly ContentPass[];
    placements: LayoutResult<string>['placements'];
    overflow: Overflow | undefined;
  };
}

function outside(placements: ReadonlyMap<string, Rect>, container: Size): Required<Overflow> {
  const over = { w: 0, h: 0, left: 0, top: 0 };
  for (const rect of placements.values()) {
    over.w = Math.max(over.w, rect.x + rect.w - container.w);
    over.h = Math.max(over.h, rect.y + rect.h - container.h);
    over.left = Math.max(over.left, -rect.x);
    over.top = Math.max(over.top, -rect.y);
  }
  return over;
}

/** Whether a pass stated an overflow of its own rather than carrying its input's along. */
function reportsOverflow(from: LayoutResult<string>, to: LayoutResult<string>): boolean {
  return to.overflow !== from.overflow;
}

/** Keep the overflow `base` reported and include only reach deformed since. */
function deformedOverflow(
  base: LayoutResult<string>,
  content: LayoutResult<string>,
  container: Size,
): Overflow | undefined {
  const before = outside(base.placements, container);
  const after = outside(content.placements, container);
  const added = (edge: keyof Overflow) =>
    (base.overflow?.[edge] ?? 0) + Math.max(0, after[edge] - before[edge]);
  const w = added('w');
  const h = added('h');
  const left = added('left');
  const top = added('top');
  return w || h || left || top
    ? { w, h, ...(left > 0 ? { left } : {}), ...(top > 0 ? { top } : {}) }
    : undefined;
}

const WARP_COMPOSITION = Symbol('warpComposition');

function compositionOf(strategy: object): { base: object; passes: readonly Pass[] } | undefined {
  return (strategy as { [WARP_COMPOSITION]?: { base: object; passes: readonly Pass[] } })[
    WARP_COMPOSITION
  ];
}

/** Passes belonging to a composed strategy, in application order. @internal */
export function warpPasses(strategy: object): readonly Pass[] | undefined {
  return compositionOf(strategy)?.passes;
}

/**
 * `strategy` with `passes` run over its result, in order, as one strategy.
 *
 * ```ts
 * const hand = warp(stripStrategy, [bow(0.4), swell({ reach: 160, lift: 28 })]);
 * ```
 *
 * When the base declares a `configSpec`, the composed spec adds each pass's keys, so a typo in
 * a camera key is caught like any other. Gestures run the passes' inverses in
 * reverse, so `reduce` and `dispatchAffordance` reach the base strategy in the
 * space it laid out in.
 *
 * Throws a `WindeaseError` at composition time — not at gesture time — for a
 * pass that moves rects without supplying an inverse.
 *
 * @group Layout
 */
export function warp<TState, TMeta = unknown>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  suppliedPasses: readonly Pass[],
): LayoutStrategy<TState, string, TMeta> {
  const name = `warp(${[strategy.name, ...suppliedPasses.map((pass) => pass.name)].join(', ')})`;
  const inner = compositionOf(strategy);
  if (inner) strategy = inner.base as LayoutStrategy<TState, string, TMeta>;
  const passes = [...(inner?.passes ?? []), ...suppliedPasses];
  for (const pass of passes) {
    if (pass.moves && !pass.invert) {
      throw new WindeaseError(
        'pass-not-invertible',
        `Pass '${pass.name}' moves rects but supplies no inverse; warp(${strategy.name}) cannot run gestures through it`,
      );
    }
  }

  const configSpec =
    strategy.configSpec &&
    Object.assign({}, strategy.configSpec, ...passes.map((pass) => pass.configSpec));
  if (configSpec && strategy.configSpec) inheritSharedFlatFields(configSpec, strategy.configSpec);

  const allContent = passes.every((pass) => pass.affectsOverflow !== false);
  trace('layout', `${name}: composed over ${passes.length} pass(es)`);
  const geometry = strategy as typeof strategy & GeometryHooks<TState>;
  const float: SizedFloatHook<TState> | undefined = strategy.float;
  const floatFrames = float && new WeakMap<LayoutPoint, { id: string; flat: PlacedRect }>();

  const needsPointerFrame = passes.some((pass) => pass.invert !== undefined);
  const basePointer = (
    pointer: LayoutPoint | undefined,
    input: Pick<PassArgs, 'items' | 'options'> & { state?: unknown; container?: Size | undefined },
    frames?: (LayoutPoint | undefined)[],
  ) => {
    if (!pointer) return undefined;
    const { container } = input;
    if (!container) return needsPointerFrame ? undefined : pointer;
    return (frames ?? pointersFor(passes, pointer, { ...input, container, state: input.state }))[0];
  };

  const compose = (
    input: LayoutInput<TState>,
    seeFrame?: (placements: ReadonlyMap<string, PlacedRect>) => void,
    projectTravel = true,
  ): LayoutResult<string> => {
    const args: PassArgs = {
      items: input.items,
      container: input.container,
      state: input.state,
      options: input.options,
      ...(input.pointer ? { pointer: input.pointer } : {}),
    };
    const pointers = pointersFor(passes, input.pointer, args);
    const { pointer: _screen, preview, ...rest } = input;
    // A strategy with `cellAt` gets the preview cursor at the point `cellAt` would get.
    const cursorAt = (cursor: LayoutPoint) =>
      strategy.cellAt
        ? pointOnCell(cursor, args, input.hidden).point
        : invertPoint(passes, cursor, args);
    const inner = basePointer(input.pointer, args, pointers);
    let result = strategy.layout({
      ...rest,
      ...(inner ? { pointer: inner } : {}),
      ...(preview ? { preview: { ...preview, cursor: cursorAt(preview.cursor) } } : {}),
    }) as LayoutResult<string>;
    const base = result;
    const inherited = (base as WarpContent)[WARP_CONTENT];
    const inheritedContent =
      inherited?.placements === base.placements && inherited.overflow === base.overflow
        ? inherited
        : undefined;
    seeFrame?.(base.placements);
    const splitsGridSeams = passes.some((pass) =>
      (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(args),
    );
    if (splitsGridSeams) result = splitGridSeams(result);
    passes.forEach((pass) => {
      const axis = (pass as Partial<SwellPass>)[SWELL_SPLIT_AXIS]?.(args);
      if (axis) result = splitGridSeams(result, axis);
    });
    const split = result !== base;
    const unsplitIds = new Set(base.affordances.map(({ id }) => id));
    const frames = new Map<string, WarpFrames>(
      result.affordances.map((a) => [
        a.id,
        {
          original: unsplitIds.has(a.id) ? a : ((a as TrackBand)[FLAT_TRACK_SEAM] ?? a),
          frames: [a.rect],
          ...(a.childId !== undefined &&
          (a.kind === 'drag-xy' ||
            a.kind === 'drag-y' ||
            a.kind === 'drag-x' ||
            desktopResizeEdge(a) !== undefined)
            ? { panes: [result.placements.get(a.childId)] }
            : {}),
        },
      ]),
    );
    let moved = false;
    let viewportOverflowChanged = false;
    // The last result whose overflow was stated outright; reach grows from there.
    let stated = inheritedContent?.base ?? base;
    const replays = inheritedContent !== undefined || !allContent;
    const chain: ContentPass[] = [...(inheritedContent?.chain ?? [])];
    let collisions: Set<string> | undefined;
    const traceCollisions = base.channelRects?.length && isTraceEnabled('layout');
    passes.forEach((pass, i) => {
      const passArgs = { ...args, pointer: pointers[i] };
      const mapped = pass.apply(result, passArgs);
      const reused = traceCollisions ? passChannelCollisions.get(mapped) : undefined;
      if (reused) {
        collisions ??= new Set();
        for (const key of reused) collisions.add(key);
      }
      if (pass.affectsOverflow !== false) chain.push({ pass, args: passArgs });
      else viewportOverflowChanged ||= reportsOverflow(result, mapped);
      if (!replays && reportsOverflow(result, mapped)) stated = mapped;
      if (pass.moves && result !== mapped) moved = true;
      result = mapped;
      seeFrame?.(result.placements);
      for (const affordance of result.affordances) {
        const recorded = frames.get(affordance.id);
        recorded?.frames.push(affordance.rect);
        recorded?.panes?.push(
          affordance.childId === undefined ? undefined : result.placements.get(affordance.childId),
        );
      }
    });
    if (collisions)
      trace('layout', `pass channels reuse rectangle keys: ${[...collisions].join(', ')}`);
    if ((moved || split) && frames.size > 0) {
      result = {
        ...result,
        affordances: result.affordances.map((a): WarpedAffordance => {
          const mapped = frames.get(a.id);
          if (mapped?.frames.length !== passes.length + 1) return a;
          const tagged: WarpedAffordance = copyWithLazyBounds(a);
          tagged[WARPED_AFFORDANCE] = unscopedAffordanceId(a.id).startsWith(FLOATING_DRAG_PREFIX)
            ? {
                ...mapped,
                shown: result.placements,
                ...(result.sticky ? { sticky: result.sticky } : {}),
              }
            : mapped;
          return tagged;
        }),
      };
    }
    if (floatFrames) {
      for (const [id, shown] of result.placements) {
        const flat = base.placements.get(id);
        if (flat) floatFrames.set(shown, { id, flat });
      }
    }
    if (!moved && !inheritedContent && !viewportOverflowChanged) return result;
    const flatBase = inheritedContent?.base ?? base;
    let content = replays ? flatBase : result;
    if (replays) {
      for (const { pass, args: passArgs } of chain) {
        const next = pass.apply(content, passArgs);
        if (reportsOverflow(content, next)) stated = next;
        content = next;
      }
    }
    const overflow = deformedOverflow(stated, content, input.container);
    if (
      projectTravel &&
      geometry[STRIP_PROPOSALS] &&
      passes.some(
        (pass) =>
          (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(args) ||
          (pass as Partial<SwellPass>)[SWELL_AXIS]?.(args) !== undefined,
      )
    ) {
      result = {
        ...result,
        affordances: result.affordances.map((drawn) => {
          const original = frames.get(drawn.id)?.original;
          if (!original?.bury || !drawn.buryTravel) return drawn;
          const { bounds, bury } = original;
          if (!bounds) return drawn;
          const axis = bounds.orientation === 'horizontal' ? 'x' : 'y';
          const deltaKey = axis === 'x' ? 'dx' : 'dy';
          const extent = axis === 'x' ? 'w' : 'h';
          const center = (rect: Rect) => rect[axis] + rect[extent] / 2;
          const distance = (delta: number, fallback: number) => {
            if (!Number.isFinite(delta)) return fallback;
            if (!delta) return 0;
            const seam = projectResize(input, original, drawn.id, {
              affordanceId: original.id,
              kind: 'drag',
              payload: { [deltaKey]: delta },
            });
            return seam ? Math.abs(center(seam.rect) - center(drawn.rect)) : fallback;
          };
          return {
            ...drawn,
            buryTravel: {
              min:
                bury.atMin === undefined
                  ? drawn.buryTravel.min
                  : distance(bounds.valueMin - bounds.valueNow, drawn.buryTravel.min),
              max:
                bury.atMax === undefined
                  ? drawn.buryTravel.max
                  : distance(bounds.valueMax - bounds.valueNow, drawn.buryTravel.max),
            },
          };
        }),
      };
    }
    const { overflow: _viewportOverflow, ...viewport } = result;
    const tagged: WarpContent = {
      ...viewport,
      ...(overflow ? { overflow } : {}),
      [WARP_CONTENT]: {
        base: flatBase,
        chain,
        placements: result.placements,
        overflow,
      },
    };
    return recordFlatPlacements(tagged, base);
  };

  const projectResize = (
    input: Omit<LayoutInput<TState>, 'state'> & { state: TState | undefined },
    original: Affordance,
    drawnId: string,
    event: LayoutEvent,
    gridTrack = false,
  ): Affordance | undefined => {
    if (gridTrack) {
      const patch = geometry[GRID_TRACK_PROPOSAL]?.({
        ...input,
        affordance: original,
        event,
      });
      if (!patch) return undefined;
      const options = { ...input.options, ...patch };
      const state = (input.state ?? strategy.initialState?.(input.items, options)) as TState;
      const result = compose({ ...input, options, state }, undefined, false);
      return result.affordances.find(({ id }) => id === drawnId);
    }
    const writes = geometry[STRIP_PROPOSALS]?.({
      ...input,
      affordance: original,
      event:
        input.pointer && !event.layoutPointer ? { ...event, layoutPointer: input.pointer } : event,
    });
    if (!Array.isArray(writes) || !writes.length) return undefined;
    const patches = new Map<string, LayoutItem['placement']>(
      writes.map(({ id, patch }) => [id, patch]),
    );
    const items = input.items.map((item) => {
      const patch = patches.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    });
    const state = (input.state ?? strategy.initialState?.(items, input.options)) as TState;
    const result = compose({ ...input, items, state }, undefined, false);
    return result.affordances.find(({ id }) => id === drawnId);
  };

  const correctResize = (
    screen: LayoutEvent,
    flat: LayoutEvent,
    input: Omit<LayoutInput<TState>, 'state'> & { state: TState | undefined },
    drawn: Affordance | undefined,
    frames: WarpFrames | undefined,
  ): LayoutEvent => {
    const screenPoint = screen.payload.point;
    if (
      (!geometry[STRIP_PROPOSALS] && !geometry[GRID_TRACK_PROPOSAL]) ||
      !drawn ||
      !frames ||
      (drawn.kind !== 'resize-x' && drawn.kind !== 'resize-y') ||
      !screenPoint ||
      screen.kind !== 'drag'
    )
      return flat;
    const axis = drawn.kind === 'resize-x' ? 'x' : 'y';
    const deltaKey = axis === 'x' ? 'dx' : 'dy';
    const { point: flatPoint, grabOffset: flatGrab } = flat.payload;
    if (!flatPoint) return flat;
    // The seam may lag the pointer, so measure from the seam and not the last move.
    const change =
      flatPoint[axis] -
      (flatGrab?.[axis] ?? 0) -
      seamCenter(frames.original.rect, axis, frames.original.seamSlice);
    if (!change) return flat;
    const gridTrack = Boolean(
      geometry[GRID_TRACK_PROPOSAL] && parseTrackSeam(unscopedAffordanceId(frames.original.id)),
    );
    if (!gridTrack && !geometry[STRIP_PROPOSALS]) return flat;
    const child = gridTrack ? undefined : input.items.find(({ id }) => id === drawn.childId);
    const changingDepth =
      (gridTrack ||
        (axis === 'x' &&
          (child?.hints?.aspect !== undefined || child?.hints?.turn !== undefined))) &&
      passes.some((pass) => (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(input));
    const crossSwell = passes.some(
      (pass: Pass & { [SWELL_AXIS]?: (args: PassArgs) => 'x' | 'y' | undefined }) => {
        const swellAxis = pass[SWELL_AXIS]?.(input);
        return swellAxis !== undefined && (gridTrack || swellAxis !== axis);
      },
    );
    if (!changingDepth && !crossSwell) return flat;

    const target = screenPoint[axis] - (screen.payload.grabOffset?.[axis] ?? 0);
    const start = seamCenter(drawn.rect, axis, drawn.seamSlice);
    if ((target - start) * change <= 0) return flat;

    const trialAt = (delta: number): LayoutEvent => {
      const { point } = flat.payload;
      return {
        ...flat,
        payload: {
          ...flat.payload,
          [deltaKey]: delta,
          ...(point ? { point: { ...point, [axis]: point[axis] + delta - change } } : {}),
        },
      };
    };
    const projectAt = (delta: number) => {
      const seam = projectResize(input, frames.original, drawn.id, trialAt(delta), gridTrack);
      return seam ? seamCenter(seam.rect, axis, seam.seamSlice) : start;
    };

    // A resize can change the pane's depth and thus the scale of its seam.
    // Replay the strategy's proposed write before committing it.
    let best = change;
    let error = Infinity;
    let previous = { delta: 0, position: start };
    let delta = change;
    for (let trial = 0; trial < 8; trial++) {
      const position = projectAt(delta);
      const miss = Math.abs(target - position);
      if (miss < error) {
        best = delta;
        error = miss;
      }
      const travel = position - previous.position;
      if (miss <= 1e-5 || Math.abs(travel) <= 1e-8) break;
      const next = delta + ((target - position) * (delta - previous.delta)) / travel;
      if (!Number.isFinite(next) || next * change <= 0) break;
      previous = { delta, position };
      delta = next;
    }
    return trialAt(best);
  };

  // It seeds exactly when `strategy` does, which the type cannot follow.
  const composed: LayoutStrategyHooks<TState, string, TMeta> = {
    name,
    ...(configSpec ? { configSpec } : {}),
    ...(strategy.configConflicts ? { configConflicts: strategy.configConflicts } : {}),
    layout: (input) => compose(input) as LayoutResult<string, TMeta>,
  };

  if (strategy.initialState) {
    composed.initialState = (items, options) => strategy.initialState?.(items, options) as TState;
  }
  if (strategy.shownChildren) {
    composed.shownChildren = (input) => {
      if (!input.pointer) return strategy.shownChildren?.(input);
      const { pointer, ...rest } = input;
      const inner = basePointer(pointer, rest);
      return strategy.shownChildren?.(inner ? { ...rest, pointer: inner } : rest);
    };
  }
  if (strategy.limits) composed.limits = (input) => strategy.limits?.(input);
  if (float) {
    const hook: SizedFloatHook<TState> = {
      keys: float.keys,
      ...(float[FLOAT_DRAWN_SIZE] && {
        [FLOAT_DRAWN_SIZE]: (...args) => float[FLOAT_DRAWN_SIZE]!(...args),
      }),
      ...(float.floats && { floats: (item, options) => float.floats!(item, options) }),
      ...(float.hasImplicitPosition && {
        hasImplicitPosition: (item, options) => float.hasImplicitPosition!(item, options),
      }),
      ...(float.release && { release: (input) => float.release!(input) }),
      place(input) {
        const { pointer, ...rest } = input;
        const context = {
          items: input.items ?? [],
          ...(input.container ? { container: input.container } : {}),
          state: input.state,
          options: input.options,
          ...(pointer ? { pointer } : {}),
        };
        const innerPointer = basePointer(pointer, context);
        const local = innerPointer ? { ...rest, pointer: innerPointer } : rest;
        if (!input.container) return float.place(local);
        const args = { ...context, container: input.container };
        // A position hold carries the previously drawn frame itself. Its
        // top-left was projected at the frame's depth, even after reordering.
        const held = floatFrames?.get(input.at);
        if (input.incumbent && held?.id === input.id) {
          return float.place({ ...local, at: held.flat });
        }
        const item = input.incumbent ?? input.incoming;
        const size = item
          ? (float[FLOAT_DRAWN_SIZE]?.(item, input.options, input.size, !input.incumbent) ??
            input.size ??
            itemSize(item) ??
            undefined)
          : input.size;
        const at = invertFloatPoint(passes, input.at, args, size, input.id);
        return float.place({ ...local, at });
      },
    };
    composed.float = hook;
  }
  const contains = (rect: Rect, at: LayoutPoint) =>
    at.x >= rect.x && at.x < rect.x + rect.w && at.y >= rect.y && at.y < rect.y + rect.h;

  /** Invert a point outside the panes through the grid cell drawn there. */
  const gridCellPoint = (
    point: LayoutPoint,
    args: PassArgs,
  ): { at: LayoutPoint; betweenRows: boolean } | undefined => {
    const gridCells = geometry[GRID_CELLS];
    if (!gridCells) return;
    const pointers = pointersFor(passes, args.pointer, args);
    const localArgs = passes.map((_, i) => ({ ...args, pointer: pointers[i] }));
    let active = false;
    let sharedAxis: 'x' | 'y' | undefined;
    let separable = true;
    for (const [i, pass] of passes.entries()) {
      const local = localArgs[i]!;
      const tilt = (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS];
      const swell = (pass as Partial<SwellPass>)[SWELL_AXIS];
      const axis = tilt?.(local) ? 'y' : swell?.(local);
      if (pass.moves && !tilt && !swell) {
        separable = false;
        active ||= pass.invertAffordance !== undefined;
      }
      if (!axis) continue;
      active = true;
      if (sharedAxis && sharedAxis !== axis) separable = false;
      sharedAxis = axis;
    }
    if (!active) return;

    const cells = gridCells.call(geometry, { ...args, state: args.state as TState | undefined });
    if (!cells?.cols || !cells.rows) return;
    const { cols, rows } = cells;
    const project = (
      placements: Map<string, PlacedRect>,
      frames?: ReadonlyMap<string, PlacedRect>[],
    ) => {
      let result: LayoutResult<string> = { placements, affordances: [] };
      frames?.push(placements);
      for (const [index, pass] of passes.entries()) {
        result = pass.apply(result, localArgs[index]!);
        frames?.push(result.placements);
      }
      return result.placements;
    };

    // On a shared projection axis, a cell's drawn interval depends only on
    // its track on that axis. A representative line suffices to reject whole
    // rows or columns, including with nonuniform or overlapping tracks.
    // Keep a gap's next track so its leading edge is available to hit testing.
    let trackWindow: number[] | undefined;
    if (separable && sharedAxis) {
      const axis = sharedAxis;
      const extent = axis === 'x' ? 'w' : 'h';
      const count = axis === 'x' ? cols : rows;
      const step = axis === 'x' ? 1 : cols;
      const line = new Map<string, PlacedRect>();
      for (let i = 0; i < count; i++) {
        line.set(String(i * step), axis === 'x' ? cells.at(i, 0) : cells.at(0, i));
      }
      const shown = project(line);
      trackWindow = [];
      let neededByGap = false;
      for (let i = 0; i < count; i++) {
        const rect = shown.get(String(i * step))!;
        const next = shown.get(String((i + 1) * step));
        const onTrack = point[axis] >= rect[axis] && point[axis] < rect[axis] + rect[extent];
        const inGap =
          point[axis] >= rect[axis] + rect[extent] &&
          next !== undefined &&
          point[axis] < next[axis];
        if (onTrack || inGap || neededByGap) trackWindow.push(i);
        neededByGap = inGap;
      }
    }

    const localCols = sharedAxis === 'x' ? trackWindow : undefined;
    const localRows = sharedAxis === 'y' ? trackWindow : undefined;
    const colCount = localCols?.length ?? cols;
    const rowCount = localRows?.length ?? rows;
    if (!colCount || !rowCount) return;
    const placements = new Map<string, PlacedRect>();
    for (let r = 0; r < rowCount; r++) {
      const row = localRows?.[r] ?? r;
      for (let c = 0; c < colCount; c++) {
        const col = localCols?.[c] ?? c;
        placements.set(String(row * cols + col), cells.at(col, row));
      }
    }
    const frames: ReadonlyMap<string, PlacedRect>[] = [];
    const drawn = project(placements, frames);

    // Match trackAt's precedence on both axes. Actual cells take priority over gaps.
    let target: string | undefined;
    let gapRight: string | undefined;
    let gapBelow: string | undefined;
    for (let i = rowCount * colCount - 1; i >= 0; i--) {
      const r = Math.floor(i / colCount);
      const c = i % colCount;
      const index = (localRows?.[r] ?? r) * cols + (localCols?.[c] ?? c);
      const id = String(index);
      const shown = drawn.get(id);
      if (!shown) continue;
      if (contains(shown, point)) {
        target = id;
        gapRight = gapBelow = undefined;
        break;
      }
      if (target || point.x < shown.x || point.y < shown.y) continue;

      const right = index % cols < cols - 1 ? String(index + 1) : undefined;
      const below = index + cols < rows * cols ? String(index + cols) : undefined;
      const pastRight = point.x >= shown.x + shown.w;
      const pastBottom = point.y >= shown.y + shown.h;
      const nextCol = pastRight && right !== undefined ? drawn.get(right) : undefined;
      const nextRow = pastBottom && below !== undefined ? drawn.get(below) : undefined;
      if (pastRight && (!nextCol || point.x >= nextCol.x)) continue;
      if (pastBottom && (!nextRow || point.y >= nextRow.y)) continue;
      target = id;
      gapRight = pastRight ? right : undefined;
      gapBelow = pastBottom ? below : undefined;
    }
    if (target === undefined) return;
    const cellFrames = frames.map((frame) => frame.get(target));
    if (!cellFrames.every((frame) => frame !== undefined)) return;
    const at = invertPoint(passes, point, args, cellFrames);
    const right = gapRight === undefined ? undefined : placements.get(gapRight);
    const below = gapBelow === undefined ? undefined : placements.get(gapBelow);
    return {
      at: {
        x: right ? Math.min(at.x, right.x - 1e-6) : at.x,
        y: below ? Math.min(at.y, below.y - 1e-6) : at.y,
      },
      betweenRows: below !== undefined,
    };
  };

  const pointOnCell = (point: LayoutPoint, args: PassArgs, hidden?: HiddenItem[]) => {
    if (!passes.some((pass) => pass.invertAffordance))
      return { point: invertPoint(passes, point, args), missedPane: false };
    const frames: ReadonlyMap<string, PlacedRect>[] = [];
    const state = (
      args.state === undefined ? strategy.initialState?.(args.items, args.options) : args.state
    ) as TState;
    const result = compose(
      {
        items: args.items,
        container: args.container,
        state,
        options: args.options,
        ...(hidden ? { hidden } : {}),
        ...(args.pointer ? { pointer: args.pointer } : {}),
      },
      (placements) => frames.push(placements),
      false,
    );
    let hit: { id: string; z: number } | undefined;
    for (const { id } of args.items) {
      const rect = result.placements.get(id);
      if (rect && contains(rect, point) && (!hit || rect.z >= hit.z)) hit = { id, z: rect.z };
    }
    const hitFrames = hit && frames.map((frame) => frame.get(hit.id));
    const cell = hit ? undefined : gridCellPoint(point, args);
    const innerPoint =
      cell?.at ??
      invertPoint(
        passes,
        point,
        args,
        hitFrames?.every((rect) => rect !== undefined) ? hitFrames : undefined,
      );
    // A globally inverted point can land inside a flat pane even though the
    // pointer missed it on screen. Preserve the empty-cell fallback only
    // when the inverse is outside every drawn pane's original frame.
    const missedPane =
      !hit &&
      !cell?.betweenRows &&
      [...(frames[0]?.values() ?? [])].some((rect) => contains(rect, innerPoint));
    return { point: innerPoint, missedPane };
  };

  Object.assign(
    composed,
    forwardInner<TState, TState>(
      strategy,
      {
        pointer: basePointer,
        viewport: (area, ctx) =>
          mapLayoutViewport(area, (p) => invertPoint(passes, p, { ...ctx, state: ctx.state })),
        event: (e, { items, container, state, options, affordance, hidden }) => {
          const mapped = (affordance as WarpedAffordance | undefined)?.[WARPED_AFFORDANCE];
          const event = mapped ? { ...e, affordanceId: mapped.original.id } : e;
          const input = {
            items,
            container,
            state,
            options,
            ...(hidden ? { hidden } : {}),
            ...(e.layoutPointer ? { pointer: e.layoutPointer } : {}),
          };
          const flat = invertEvent(passes, event, input, mapped, affordance);
          const point = e.payload.rawPoint ?? e.payload.point;
          if (mapped?.shown && point) {
            const fillPanes = (mapped.original as FloatDragAffordance)[FLOAT_FILL_PANES];
            const payload: typeof flat.payload & { [FLOAT_FILL_TARGET]?: string | null } = {
              ...flat.payload,
            };
            if (fillPanes && !(FLOAT_FILL_TARGET in flat.payload)) {
              let target: { id: string; rank: number } | undefined;
              const viewport = e.layoutViewport;
              for (const id of fillPanes.keys()) {
                const rect = mapped.shown.get(id);
                if (!rect) continue;
                const inset = mapped.sticky?.get(id);
                const shown = viewport ? stuckRect(rect, inset, viewport) : rect;
                const filledPane = mapped.panes?.at(-1);
                const inFilledFrame =
                  !viewport &&
                  inset &&
                  filledPane &&
                  rect.x === filledPane.x &&
                  rect.y === filledPane.y &&
                  rect.w === filledPane.w &&
                  rect.h === filledPane.h;
                const hit = inFilledFrame ? (e.payload.point ?? point) : point;
                const rank = shown.z;
                if (contains(shown, hit) && (!target || rank >= target.rank)) {
                  target = { id, rank };
                }
              }
              payload[FLOAT_FILL_TARGET] = target?.id ?? null;
            }
            const childId = mapped.original.childId;
            if (passes.some((pass) => INVERT_FLOAT_GRAB in pass)) {
              const item = items.find(({ id }) => id === childId);
              const frame = mapped.panes?.at(-1);
              const previous = e.payload.point;
              const ratio =
                e.payload.grabRatio ??
                (frame && previous && frame.w > 0 && frame.h > 0
                  ? {
                      x: (previous.x - (e.payload.dx ?? 0) - frame.x) / frame.w,
                      y: (previous.y - (e.payload.dy ?? 0) - frame.y) / frame.h,
                    }
                  : undefined);
              if (item && ratio) {
                payload.grabRatio = ratio;
                payload.rawPoint = invertFloatPoint(
                  passes,
                  point,
                  input,
                  fillPanes ? floatingSize(item) : mapped.panes?.[0],
                  item.id,
                  ratio,
                  mapped.panes,
                );
              }
            }
            return { ...flat, payload };
          }
          return correctResize(e, flat, input, affordance, mapped);
        },
        affordance: (affordance: WarpedAffordance) =>
          affordance[WARPED_AFFORDANCE]?.original ?? affordance,
      },
      ['cellAt'],
    ),
  );

  const cellAt = strategy.cellAt;
  if (cellAt) {
    composed.cellAt = (input) => {
      const { point, missedPane } = pointOnCell(
        input.point,
        { ...input, state: input.state },
        input.hidden,
      );
      const pointer = basePointer(input.pointer, { ...input, state: input.state });
      const { pointer: _viewportPointer, ...rest } = input;
      const cell = cellAt.call(strategy, { ...rest, point, ...(pointer ? { pointer } : {}) });
      return missedPane && cell !== null ? undefined : cell;
    };
  }

  Object.assign(composed, { [WARP_COMPOSITION]: { base: strategy, passes } });
  return withInnerStrategy(
    composed as LayoutStrategy<TState, string, TMeta>,
    strategy,
    'shared',
    undefined,
    (options) => {
      let axis: CrossSizeAxis | undefined;
      for (const pass of passes) {
        if (!pass.moves) continue;
        axis = combineCrossSizeAxes(
          axis,
          pass.crossSizeAxis ? pass.crossSizeAxis(options) : 'both',
        );
        if (axis === 'both') break;
      }
      return axis;
    },
    basePointer,
  );
}
