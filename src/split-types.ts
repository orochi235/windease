import type { Size } from './layout-types.js';
import type { NodeId } from './node.js';

/**
 * Refuse a split that would push its panes below their floors, as tmux says
 * "no space for new pane". The store keeps no geometry, so the caller passes
 * the extent it last laid the split node out at.
 */
export interface SplitStrict {
  /** The split node's current extent. */
  size: Size;
  /** The floor for every pane the split creates, and at least the split
   *  node's own. Default none: only `hints.minSize` counts. */
  minSize?: Size | undefined;
  /** Measurements for existing panes whose `hints.sizing` asks for content size. */
  naturalSizes?: ReadonlyMap<NodeId, Size> | undefined;
}

/**
 * Input bag for `Store.split`. Discriminated on `direction`, so each mode
 * requires exactly the ids it needs.
 *
 * Named `SplitInput` to match `CreateNodeInput`.
 */
export type SplitInput =
  | {
      direction: 'x' | 'y';
      /** Total children after the split. Default 2, must be >= 2. */
      into?: number | undefined;
      /** Required in wrap mode; unused when flattening or reconfiguring. */
      groupId?: NodeId | undefined;
      /** Length must be `into - 1`. */
      newIds: readonly NodeId[];
      /** Options for a new or reconfigured strip. The split's direction sets
       * its axis. A split into same-axis siblings uses their parent config. */
      config?: Record<string, unknown> | undefined;
      force?: boolean | undefined;
      strict?: SplitStrict | undefined;
    }
  | {
      direction: 'both';
      /** `[cols, rows]`. Both >= 1, product >= 2. Use `'x'` for one row at a root. */
      into: readonly [number, number];
      /** Outer group, then one per column, left to right. */
      groupIds: readonly NodeId[];
      /** Length must be `cols * rows - 1`. Fills column-major. */
      newIds: readonly NodeId[];
      config?: Record<string, unknown> | undefined;
      force?: boolean | undefined;
      strict?: SplitStrict | undefined;
    }
  | {
      /**
       * One `gridStrategy` container, no nesting.
       *
       * Grid honors `placement.span`. A tracked axis can emit draggable
       * gutters that update its track list, while a uniform axis can emit
       * gutters that adjust pane spans.
       */
      direction: 'grid';
      into: number;
      /** Passed through to the grid config; grid's default applies if omitted. */
      cols?: number | undefined;
      groupId?: NodeId | undefined;
      newIds: readonly NodeId[];
      config?: Record<string, unknown> | undefined;
      force?: boolean | undefined;
      strict?: SplitStrict | undefined;
    };
