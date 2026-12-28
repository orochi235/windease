import type { CSSProperties, ReactNode } from 'react';
import type { AcceptPolicy } from '../../dnd/DragEngine/index.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import type { DropIntent, NodeHints, NodeId } from '../../index.js';
import type { LockSet } from '../../lock.js';
import type { ElementInput } from '../../view-dom.js';
import type { AffordanceRenderer } from '../affordances.js';
import type { DropIntentContext } from '../dnd/useDropIntentTarget.js';
import type { SplitPreviewMode } from '../dnd/useDropPreview.js';

export interface CommonBindingProps {
  id?: NodeId;
  parentId?: NodeId;
  order?: number;
  meta?: Record<string, unknown>;
  placement?: Record<string, unknown>;
  /** Layout hints a strategy reads: `minSize`, `maxSize`, `preferredSize`, and
   *  `sizing` for content-measured axes. Reconciled on change. */
  hints?: NodeHints;
  /** `true` hides the node and `false` shows it, on every render. Unset, it is
   *  shown on mount and later hides and shows are left to whoever makes them. */
  hidden?: boolean;
  /** On unmount, move this node's children here instead of destroying them
   *  with it, as `store.unregisterNode(id, { rehome })` does. Ignored when the
   *  target is gone, lacks container capability, or sits inside this node.
   *  An empty container is a valid destination. */
  rehome?: NodeId;
  /** When true, registers this preset's wrapper element as a drop target so
   *  consumers can drag items into it. The element must have a container
   *  capability. Zone declares one by default. Panel can declare one through
   *  `container` or acquire one through `store.ensureContainer`. */
  acceptsDrops?: boolean;
  /** Let a drop onto the middle of a child stack the two into one tabbed
   *  container. Off by default, like `<Container stackOnDrop>`: the gesture
   *  restructures the tree. Requires `acceptsDrops`. Unset, it falls back to
   *  `config.drop.stack`. */
  stackOnDrop?: boolean;
  /** Let a drop in a cross-axis band of a child split that child's slot into a
   *  two-pane strip. Off by default. Requires `acceptsDrops`. Unset, it falls
   *  back to `config.drop.split`. */
  splitOnDrop?: boolean;
  /**
   * What a prospective split draws, on a preset that hosts a layout — the
   * `<Container splitPreview>` contract. `'layout'`, the default, shrinks the
   * onto-pane to the half it will actually get and puts the dragged node in
   * the other; `'element'` shades that half over the un-shrunk pane.
   *
   * `'none'` suppresses both the shade and relayout. The mode applies to every
   * split the preset resolves, including one onto a pane of a nested container,
   * whose own `splitPreview` is not read.
   */
  splitPreview?: SplitPreviewMode;
  /**
   * The element that scrolls this preset's content — the wrapper carrying
   * `overflow: auto`, not the preset's own box. Reports its offset so a pane's
   * visible position is what keyboard navigation compares, and gives a drag
   * held near that wrapper's edge something to scroll.
   */
  scrollRef?: ElementInput;
  /** Ramp shape for that edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions;
  /** Replace the built-in drop hit-test — the callback `<Container dropIntent>`
   *  takes, on the preset that hosts the layout. */
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
  /** Override this preset's drop acceptance — the callback `<Container acceptPolicy>`
   *  takes. Runs on every drag `pointermove`. */
  acceptPolicy?: AcceptPolicy;
  /** Permissions restricting what the user may do to this node. `true` locks
   *  every supported axis except `hide`, which must be named explicitly. */
  lock?: boolean | LockSet;
  /** Hold a slot in the parent's childOrder. `true` holds the current index. */
  pinned?: boolean | number;
}

export interface PresentationalProps {
  className?: string;
  style?: CSSProperties;
  title?: ReactNode;
  children?: ReactNode;
  'data-testid'?: string;
}

/** Seam-rendering knobs shared by the presets that can host a layout. Mirrors
 *  the same-named props on `<Container>`; see those for the full contract. */
export interface AffordanceHostProps {
  /** Render the strategy's affordances (e.g. strip's resize gutter). Pass a
   *  function to fully replace the built-in handle per affordance. */
  affordances?: boolean | AffordanceRenderer;
  /** Pad the hit area by this many pixels perpendicular to the gutter, so a
   *  4px seam is easier to grab. Default 4. */
  affordanceHitPad?: number;
  /** Pixels an arrow key moves a focused seam. `Home` / `End` jump to its
   *  reported minimum / maximum instead. Default 8. */
  affordanceKeyStep?: number;
  /** Whether the affordances drawn here are tab stops: seams, and also title bands,
   *  window controls, page buttons and reveal handles. Default true. */
  affordanceTabStops?: boolean;
}
