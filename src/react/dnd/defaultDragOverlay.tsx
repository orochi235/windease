import type { CSSProperties, ReactNode } from 'react';
import type { DragState } from '../../dnd/DragController.js';
import type { Node, NodeId } from '../../index.js';

/** What a {@link DragOverlayRenderer} is given: the node being dragged, where
 *  the cursor is, and whether the current target would refuse it. */
export interface DragOverlayContext {
  draggingId: NodeId;
  cursor: { x: number; y: number };
  node: Node | undefined;
  hover: DragState['hover'];
  rejected: boolean;
}

/** Draws the drag ghost above the drag document. Use viewport cursor
 *  coordinates to position custom content, or return `null` to hide it. */
export type DragOverlayRenderer = (ctx: DragOverlayContext) => ReactNode;

/** The drag document's visible box, which `useOverlayMount` publishes on the ghost's host. */
const VISIBLE = {
  left: 'var(--windease-visible-left, 0px)',
  top: 'var(--windease-visible-top, 0px)',
  right: 'var(--windease-visible-right, 100vw)',
  bottom: 'var(--windease-visible-bottom, 100vh)',
};

/** Pixels kept between the chip and each edge of that box. */
const EDGE_GAP = 8;

/** Center the chip on `at`, shifted as far as it must be to stay between `start` and `end`. */
function centerWithin(at: number, start: string, end: string): string {
  return `clamp(${start} + ${EDGE_GAP - at}px, -50%, ${end} - 100% - ${EDGE_GAP + at}px)`;
}

const BASE_STYLE: CSSProperties = {
  position: 'fixed',
  pointerEvents: 'none',
  zIndex: 9999,
  padding: '6px 10px',
  borderRadius: 4,
  fontSize: 13,
  fontFamily: 'system-ui, sans-serif',
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
  maxWidth: `calc(${VISIBLE.right} - ${VISIBLE.left} - ${2 * EDGE_GAP}px)`,
  maxHeight: `calc(${VISIBLE.bottom} - ${VISIBLE.top} - ${2 * EDGE_GAP}px)`,
  textOverflow: 'ellipsis',
  overflow: 'hidden',
  userSelect: 'none',
};

const ACCEPTED_STYLE: CSSProperties = {
  background: 'rgba(40, 90, 180, 0.85)',
  color: 'white',
  border: '1px solid rgba(255, 255, 255, 0.6)',
};

const REJECTED_STYLE: CSSProperties = {
  background: 'rgba(180, 40, 40, 0.85)',
  color: 'white',
  border: '1px solid rgba(255, 220, 220, 0.8)',
};

/**
 * Default cursor-following ghost. Shipped as a named export so consumers can
 * compose / wrap / override. Renders a small chip with the node's `meta.title`
 * (falling back to its id), switching to a red `not-allowed` style when the
 * drag would be rejected at the current hover.
 *
 * @group Components
 */
export const defaultDragOverlay: DragOverlayRenderer = ({ draggingId, cursor, node, rejected }) => {
  const title = node?.meta?.title;
  const label = typeof title === 'string' && title.trim() ? title : draggingId;
  const style: CSSProperties = {
    ...BASE_STYLE,
    ...(rejected ? REJECTED_STYLE : ACCEPTED_STYLE),
    left: cursor.x,
    top: cursor.y,
    transform: `translate(${centerWithin(cursor.x, VISIBLE.left, VISIBLE.right)}, ${centerWithin(cursor.y, VISIBLE.top, VISIBLE.bottom)})`,
  };
  return (
    <div
      aria-hidden="true"
      data-testid="windease-drag-overlay"
      data-rejected={rejected ? 'true' : 'false'}
      style={style}
    >
      {label}
    </div>
  );
};
