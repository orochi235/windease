import { type CSSProperties, createContext, type ReactNode, useContext } from 'react';
import type { NodeId, PlacementCommit, Rect, Size, StickyInset, VisibleRect } from '../index.js';
import type { ContainerLayout } from './useContainerLayout.js';

export type { Rect };

/** What a container publishes to its children: their placements, which of
 *  them went unplaced, and the settle duration for moves between them. */
export interface LayoutInfo {
  /** The container whose strategy produced this layout. */
  containerId?: NodeId;
  placements: ReadonlyMap<NodeId, Rect>;
  /** Per-placement values the strategy attached and the core never read; see
   *  `LayoutResult.channels`. Absent unless the strategy emitted some. */
  channels?: ReadonlyMap<NodeId, Record<string, number>>;
  /** Placements held in view while the container scrolls, and the part in view they
   *  are held against; see `ContainerLayout.sticky`. Absent unless the
   *  strategy emitted some. */
  sticky?: ReadonlyMap<NodeId, StickyInset>;
  visible?: VisibleRect;
  /** The viewport used by the strategy, also used to size unplaced measurement probes. */
  viewport?: Size | null;
  /** Children a strategy ran and deliberately withheld. Empty whenever no
   *  strategy ran — flow mode, and a zone whose strategy isn't registered —
   *  which is what lets membership here mean "render nothing" rather than
   *  "nobody placed me". */
  unplaced: ReadonlyArray<NodeId>;
  unplacedMeasureWidths?: ReadonlyMap<NodeId, number>;
  /** @internal Children admitted to the innermost pager’s shown page. */
  pageMembers?: ReadonlySet<NodeId>;
  /** Settle animation duration in ms — children should transition between
   *  placements over this duration. 0 = no transition. */
  settleMs: number;
  /** Lets a child declare that its host owns its placement. Absent when no
   *  container is providing layout, which is why a child must tolerate it. */
  registerPlacementControl?: (id: NodeId, commit: PlacementCommit) => () => void;
  /** Lets a child offer an element as its measured content extent, for
   *  `hints.sizing`. Absent for the same reason. */
  observeNatural?: ContainerLayout['observeNatural'];
  /** The node in flight whose prospective rect these placements hold, while a
   *  drop is being previewed. That node renders hidden — the drag ghost is what
   *  the user follows — so two copies of one pane are never on screen at once. */
  previewSourceId?: NodeId;
  /** How the container arranges its children: `'placed'` at these rects, or
   *  `'flow'`, by the consumer's CSS. Absent when nothing above hosts a layout
   *  for them. Zones keep each pane's placement box in both modes. */
  mode?: 'placed' | 'flow';
  /** Store order for flow panes when a declaration or gesture manages their order. */
  flowOrder?: ReadonlyMap<NodeId, number>;
  /** Paint depth for flow panes, from each pane's `placement.rank`. */
  flowDepth?: ReadonlyMap<NodeId, number>;
  /** CSS paint depth when placed panes share a strategy depth. */
  placedDepth?: ReadonlyMap<NodeId, number>;
  /** A prospective split shade that paints beside one of this host's panes. */
  splitShade?: { id?: NodeId; style: CSSProperties };
  /** Keep pane wrappers mounted as this preset changes layout mode. */
  preserveChildBoxes?: boolean;
}

export const EMPTY_LAYOUT: LayoutInfo = { placements: new Map(), unplaced: [], settleMs: 0 };

/**
 * Raw layout context. Defaults to an empty layout, so a preset rendered
 * outside any container reads no placement rather than throwing — which is
 * what lets the same component render both inside a zone and standalone.
 */
export const LayoutContext = createContext<LayoutInfo>(EMPTY_LAYOUT);

/** The pane an armed seam would bury, published by the preset that owns
 *  the affordance layer and read by that pane's own shell. Internal: a preset's
 *  children render their own wrappers, so a prop cannot reach them. */
export const BuryArmContext = createContext<NodeId | null>(null);

/**
 * Publishes one container's layout to its subtree. Container presets do this
 * for you; use it directly only when hosting a strategy by hand.
 * @group Components
 */
export function LayoutScope({ value, children }: { value: LayoutInfo; children: ReactNode }) {
  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}

/**
 * This node's rect from the enclosing container's last layout pass, or
 * `undefined` before one has run or when the strategy withheld it. Read it to
 * position custom chrome; the presets already apply it themselves.
 * @group Hooks
 */
export function useLayoutForSelf(id: NodeId): Rect | undefined {
  return useContext(LayoutContext).placements.get(id);
}

/**
 * This node's channels from the enclosing container's last layout pass, or
 * `undefined` when the strategy emitted none. The core never reads these — a
 * host decides what `opacity` or `lod` means.
 * @group Hooks
 */
export function useChannelsForSelf(id: NodeId): Record<string, number> | undefined {
  return useContext(LayoutContext).channels?.get(id);
}

/** Whether the parent's strategy ran and withheld this child. False when no
 *  strategy ran at all.
 *
 *  @group Hooks */
export function useIsUnplaced(id: NodeId): boolean {
  return useContext(LayoutContext).unplaced.includes(id);
}

/**
 * The enclosing container's whole {@link LayoutInfo}. Prefer
 * {@link useLayoutForSelf} when one rect is all you need.
 * @group Hooks
 */
export function useLayoutContext(): LayoutInfo {
  return useContext(LayoutContext);
}
