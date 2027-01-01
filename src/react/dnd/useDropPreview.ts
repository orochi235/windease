import {
  type CSSProperties,
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import type { DragController } from '../../dnd/DragController.js';
import { SPLIT_PREVIEW, type SplitPreviewMode } from '../../dnd/dropIntent.js';
import { elementFrame } from '../../element-frame.js';
import type { DragState, HostPreview, NodeId, Rect, Store } from '../../index.js';
import { stuckRect } from '../../index.js';
import type { ScreenPoint } from '../../space.js';
import { coreOf } from '../../store/core.js';
import type { LayoutInfo } from '../LayoutContext.js';
import { useStore } from '../Provider.js';
import { useStoreDragController } from './useStoreDragController.js';

export type { SplitPreviewMode };

/** The prospective split a hover resolved to, ready to hand `HostPreview`. */
type SplitBag = NonNullable<HostPreview['split']>;

/** A preview whose cursor is still in screen pixels, as delivered by the drag controller. */
export interface ScreenDropPreview {
  screen: Omit<HostPreview, 'cursor'> & { cursor: ScreenPoint };
}

export function previewInLayout(
  preview: HostPreview | ScreenDropPreview,
  box: Element | null,
): HostPreview {
  if (!('screen' in preview)) return preview;
  const input = preview.screen;
  const { x, y } = input.cursor;
  // With no element there is no scroll or scale to take off.
  return { ...input, cursor: box ? elementFrame(box).toLayout(input.cursor) : { x, y } };
}

/** What a container needs to draw the drop it is hovering: the bag its layout
 *  runs with, and the pieces its render reads back. */
export interface DropPreviewState {
  /** Hand to `useDropContainerLayout`. Undefined unless this container is the
   *  hover target and the hover was accepted. */
  preview: ScreenDropPreview | undefined;
  /** The node in flight, while this container is previewing it. */
  sourceId: NodeId | undefined;
  /** The split to draw, or null under `'none'` and for an insert hover. */
  drawSplit: SplitBag | null;
  /** Whether `preview` carries the split — i.e. the placements hold the
   *  post-drop interior rather than the un-split slot. */
  laidOut: boolean;
}

const NOTHING: DropPreviewState = {
  preview: undefined,
  sourceId: undefined,
  drawSplit: null,
  laidOut: false,
};

/**
 * The live drop preview for one container: what its strategy should lay out as
 * if the drop had happened, and what its render should draw over the result.
 *
 * Both `<Container>` and the container presets run this, so a split aimed at a
 * preset previews exactly as one aimed at a `<Container>` does. A split is drawn
 * in the mode of the container that resolved it, defaulting to layout.
 *
 * One object for as long as the hover, its trial, and the split it would make
 * stand. The host converts the cursor again for each new `preview`, so one made
 * per render would lay out after every commit that finds the box moved, and a box
 * an animation carries moves between commits.
 */
export function useDropPreview(parentId: NodeId, ownMode: SplitPreviewMode): DropPreviewState {
  const controller = useStoreDragController();
  const store = useStore();
  useLayoutEffect(
    () => controller?.registerSplitPreview(parentId, ownMode),
    [controller, parentId, ownMode],
  );
  const dragState = useSyncExternalStore(
    useCallback((cb) => (controller ? controller.subscribe(cb) : () => {}), [controller]),
    useCallback(() => (controller ? controller.state() : null), [controller]),
    useCallback(() => null, []),
  );
  // A tear lands at the cursor, free of the layout, so there is no slot to open.
  const hover = dragState?.hover?.accepted && !dragState.hover.tear ? dragState.hover : null;
  const role = hover ? roleIn(store, hover, parentId) : undefined;
  // A store write leaves the hover's trial behind it. Render again so the host
  // is handed the trial of the tree as it now is.
  const watching = role !== undefined;
  useSyncExternalStore(
    useCallback((cb) => (watching ? store.subscribe(cb) : () => {}), [store, watching]),
    () => (watching ? coreOf(store).version : 0),
    () => 0,
  );
  const outcome = role === undefined ? undefined : controller?.previewOutcome;
  // The controller wraps the trial afresh on each read, so it is told apart by what it holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `outcome` stands while its reader and version do.
  return useMemo(
    () =>
      hover && dragState && role !== undefined
        ? previewState(controller, dragState, hover, role, outcome)
        : NOTHING,
    [
      controller,
      controller?.splitWrapperId,
      controller?.splitConfig,
      dragState,
      hover,
      role,
      outcome?.reader,
      outcome?.version,
    ],
  );
}

function previewState(
  controller: DragController | null,
  dragState: DragState,
  hover: NonNullable<DragState['hover']>,
  role: NonNullable<ReturnType<typeof roleIn>>,
  trial: DragController['previewOutcome'],
): DropPreviewState {
  const intent = hover.intent?.kind === 'split' ? hover.intent : null;
  const asked = intent?.[SPLIT_PREVIEW];
  if (asked === 'none') return NOTHING;
  const mode = asked ?? 'layout';
  const split: SplitBag | null = intent
    ? {
        ontoId: intent.ontoId,
        ...(controller?.splitWrapperId ? { wrapperId: controller.splitWrapperId } : {}),
        edge: intent.edge,
        axis: intent.axis,
        ...(controller?.splitConfig ? { config: controller.splitConfig } : {}),
      }
    : null;
  const laidOut = mode === 'layout' && split !== null;
  const previewLayout = hover.intent?.kind !== 'stack' && (split === null || laidOut);
  // The cached trial keeps its reader while the plan holds, so the host can tell it is unchanged.
  const drawsSplit = split !== null;
  const outcome = previewLayout || drawsSplit ? trial : undefined;
  if (role === 'between') {
    return previewLayout && outcome
      ? {
          ...NOTHING,
          preview: {
            screen: { insertId: dragState.draggingId, cursor: dragState.cursor, outcome },
          },
        }
      : NOTHING;
  }
  if ((role === 'target' || drawsSplit) && !outcome) return NOTHING;

  return {
    // A preview with no outcome would be run as one set by hand, without the drag's accept policies.
    preview:
      previewLayout && outcome
        ? {
            screen: {
              insertId: dragState.draggingId,
              ...(hover.insertIndex !== undefined ? { insertIndex: hover.insertIndex } : {}),
              cursor: dragState.cursor,
              ...(hover.intent?.kind === 'cell' ? { cell: hover.intent.cell } : {}),
              ...(laidOut && split ? { split } : {}),
              outcome,
            },
          }
        : undefined,
    sourceId: dragState.draggingId,
    drawSplit: split,
    laidOut,
  };
}

/**
 * Where `parentId` sits on a hover's destination side: the hovered container;
 * the target of a split onto a child of a container nested inside it; or one
 * of the containers between the two. Undefined anywhere else.
 */
function roleIn(
  store: Store,
  hover: NonNullable<DragState['hover']>,
  parentId: NodeId,
): 'hovered' | 'target' | 'between' | undefined {
  if (hover.targetId === parentId) return 'hovered';
  if (hover.intent?.kind !== 'split') return undefined;
  const targetId = store.truth.getNode(hover.intent.ontoId as NodeId)?.membership?.parentId;
  for (let id = targetId; id !== undefined && id !== hover.targetId; ) {
    if (id === parentId) return id === targetId ? 'target' : 'between';
    id = store.truth.getNode(id)?.membership?.parentId;
  }
  return undefined;
}

/** The pane whose layer the split shade shares. */
export function splitPreviewPane(
  placements: ReadonlyMap<NodeId, Rect>,
  state: DropPreviewState,
  hasLayoutPreview: boolean,
): NodeId | undefined {
  if (!state.drawSplit) return undefined;
  if (
    hasLayoutPreview &&
    state.laidOut &&
    state.sourceId !== undefined &&
    placements.has(state.sourceId)
  ) {
    return state.sourceId;
  }
  return state.drawSplit.ontoId as NodeId;
}

const CHILD_BASE: CSSProperties = { position: 'absolute' };

/**
 * Where to draw the shaded half a prospective split would hand the dragged
 * node. Geometry comes from the placements the children are already positioned
 * in, so a hover costs no second measurement.
 *
 * Which placement differs by mode: under `'layout'` the source already holds
 * the interior half, while under `'element'` the onto-child still holds the
 * whole slot and the half has to be derived from it.
 */
export function splitPreviewStyle(
  placements: ReadonlyMap<NodeId, Rect>,
  state: DropPreviewState,
  layout?: Pick<LayoutInfo, 'sticky' | 'visible'>,
  hasLayoutPreview = true,
): CSSProperties | null {
  const { drawSplit, sourceId, laidOut } = state;
  if (!drawSplit) return null;
  const half =
    hasLayoutPreview && laidOut && sourceId !== undefined ? placements.get(sourceId) : undefined;
  if (half && sourceId !== undefined) {
    const rect = layout?.visible
      ? stuckRect(half, layout.sticky?.get(sourceId), layout.visible)
      : half;
    return {
      ...CHILD_BASE,
      zIndex: Math.round(rect.z),
      left: rect.x,
      top: rect.y,
      width: rect.w,
      height: rect.h,
    };
  }
  const ontoId = drawSplit.ontoId as NodeId;
  const placed = placements.get(ontoId);
  if (!placed) return null;
  const onto = layout?.visible
    ? stuckRect(placed, layout.sticky?.get(ontoId), layout.visible)
    : placed;
  // The shade follows the pane's stacking context at the same depth. As a
  // later sibling, it paints over that pane without covering higher layers.
  const base: CSSProperties = { ...CHILD_BASE, zIndex: Math.round(onto.z) };
  return drawSplit.axis === 'y'
    ? {
        ...base,
        left: onto.x,
        width: onto.w,
        height: onto.h / 2,
        top: drawSplit.edge === 'start' ? onto.y : onto.y + onto.h / 2,
      }
    : {
        ...base,
        top: onto.y,
        height: onto.h,
        width: onto.w / 2,
        left: drawSplit.edge === 'start' ? onto.x : onto.x + onto.w / 2,
      };
}
