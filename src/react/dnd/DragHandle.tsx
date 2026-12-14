import type { CSSProperties, ReactNode } from 'react';
import type { TouchScrollMode } from '../../container-config.js';
import type { NodeId } from '../../index.js';
import { useDragHandle } from './useDragHandle.js';

/** Props for {@link DragHandle}. */
export interface DragHandleProps {
  nodeId: NodeId;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Let a touch on the handle scroll the page: `true` never drags by touch,
   *  `'hold'` drags after a press and hold. Off by default: the handle sets
   *  `touch-action: none` so a finger drags. */
  touchScroll?: boolean | TouchScrollMode;
  /** @internal Mark a preset's whole-pane grip as part of its container. */
  ownsChildren?: boolean;
}

/**
 * Wraps content in an element that starts a drag of `nodeId`. Use it when only
 * part of a panel should be grabbable — a title bar rather than the whole
 * surface, which is what `<Panel draggable>` gives you.
 * @group Components
 */
export function DragHandle({
  nodeId,
  children,
  className,
  style,
  touchScroll = false,
  ownsChildren = false,
}: DragHandleProps) {
  const handlers = useDragHandle(nodeId, { touchScroll });
  return (
    <div
      className={className}
      style={touchScroll ? style : { touchAction: 'none', ...style }}
      data-node-container={ownsChildren ? nodeId : undefined}
      data-windease-touch-scroll={touchScroll === 'hold' ? 'hold' : undefined}
      {...handlers}
    >
      {children}
    </div>
  );
}
