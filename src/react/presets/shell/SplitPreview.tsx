import type { NodeId } from '../../../index.js';
import { type DropPreviewState, splitPreviewStyle } from '../../dnd/useDropPreview.js';
import { type Rect, useLayoutContext } from '../../LayoutContext.js';

/** The shaded half a prospective split would hand the dragged node. Draws
 *  nothing for an insert hover or under `splitPreview: 'none'`. */
export function SplitPreview({
  placements,
  state,
}: {
  placements: ReadonlyMap<NodeId, Rect>;
  state: DropPreviewState;
}) {
  const style = splitPreviewStyle(placements, state, useLayoutContext());
  if (!style) return null;
  return <div className="windease-split-preview" style={style} aria-hidden="true" />;
}
