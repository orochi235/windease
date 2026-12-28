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
  /** The parent's current viewport, for a split that flattens into the parent's
   *  row. The new pane then takes room from every sibling, so the whole row is
   *  laid out and judged, not `size` alone. Other splits ignore it. */
  rowSize?: Size | undefined;
  /** Measurements for existing panes whose `hints.sizing` asks for content size,
   *  the siblings included under `rowSize`. */
  naturalSizes?: ReadonlyMap<NodeId, Size> | undefined;
}

/**
 * Input bag for `Store.split`. Discriminated on `direction`, so each mode
 * requires exactly the ids it needs.
 *
 * The split contributes one fewer new pane than `into` specifies. For a
 * two-axis split, use columns times rows as that count. A wrap uses the target
 * as its first pane. Flattening and root reconfiguration keep existing
 * siblings or children, so `into` does not describe their final child count.
 *
 * Named `SplitInput` to match `CreateNodeInput`.
 */
export type SplitInput =
  | {
      direction: 'x' | 'y';
      /** Number of panes in the split, including the target slot. Default 2, minimum 2. */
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
      /** Outer group ID, unused at a root, then one ID per column from left to right. */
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
      /** Number of panes in the split, including the target slot. Minimum 2. */
      into: number;
      /** Passed through to the grid config; grid's default applies if omitted. `config` is
       *  merged over it, so `config.cols` wins where both are given. */
      cols?: number | undefined;
      groupId?: NodeId | undefined;
      /** Length must be `into - 1`. */
      newIds: readonly NodeId[];
      config?: Record<string, unknown> | undefined;
      force?: boolean | undefined;
      strict?: SplitStrict | undefined;
    };
