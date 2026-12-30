import type { CollapseDrag } from '../collapse.js';
import type { AnyLayoutStrategy, LayoutItem, Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { LayoutPoint } from '../space.js';

export type AnyStrategy = AnyLayoutStrategy;

export type Measure = (id: NodeId) => Size | undefined;

/** Where a floated child goes and how big it is. */
export interface FloatInput {
  /** Top-left corner, relative to the container. */
  at: LayoutPoint;
  /** Written to `hints.preferredSize`, which both floating and desktop read. */
  size?: Size;
  container?: Size;
  items?: LayoutItem[];
  /** @internal What the caller measured a child of `parentId` at, when it measures for itself. */
  naturalSizeOf?: ((parentId: NodeId, id: NodeId) => Size | undefined) | undefined;
  /** @internal The active drag used by the destination collapse policy. */
  drag?: CollapseDrag;
  /** The previous parent's strategy, so a transfer releases its old state. */
  from?: AnyStrategy;
}
