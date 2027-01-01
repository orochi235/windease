import type { CSSProperties, ReactNode } from 'react';
import type { TouchScrollMode } from '../../container-config.js';
import { listenForGripTouch } from '../../dnd/touchHold-dom.js';
import type { NodeId } from '../../index.js';
import { bindGripPresses } from './pointerDrag.js';
import { useDragHandle } from './useDragHandle.js';

/** Props for {@link DragHandle}. */
const bindClaimingGrip = bindGripPresses(listenForGripTouch);

export interface DragHandleProps {
  nodeId: NodeId;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Let a touch on the handle scroll the page: `true` never drags by touch,
   *  `'hold'` drags after a press and hold. Off by default: the handle sets
   *  `touch-action: none` so a finger drags. A containing `reorder: true`
   *  pane or surrounding DragHandle must also allow touch scrolling, since
   *  the browser intersects their touch actions with this handle's.
   *  A scrollable element inside the grip still scrolls by touch. Give
   *  that element `touch-action: none` to make a swipe there drag. A handle
   *  styled `display: contents` has no box to take touches, so a swipe on it
   *  scrolls. */
  touchScroll?: boolean | TouchScrollMode;
  /** @internal Mark a preset's whole-pane grip as part of its container. */
  ownsChildren?: boolean;
  /** @internal Keep a preset's content mounted while its grip is disabled. */
  enabled?: boolean;
}

/**
 * Wraps content in an element that starts a drag of `nodeId`. Use it when only
 * part of a panel should be grabbable — a title bar rather than the whole
 * surface, which is what `<Panel draggable>` gives you. Text fields and
 * editable content keep their editing gestures.
 * @group Components
 */
export function DragHandle({
  nodeId,
  children,
  className,
  style,
  touchScroll = false,
  ownsChildren = false,
  enabled = true,
}: DragHandleProps) {
  const handlers = useDragHandle(nodeId, { touchScroll, enabled });
  const claimsTouch = handlers.draggable === false && !touchScroll;
  const gripStyle: CSSProperties = {
    touchAction: claimsTouch ? 'none' : undefined,
    ...style,
  };
  return (
    <div
      className={className}
      style={enabled ? gripStyle : { display: 'contents', ...style }}
      data-node-container={ownsChildren ? nodeId : undefined}
      {...handlers}
      ref={claimsTouch ? bindClaimingGrip : handlers.ref}
    >
      {children}
    </div>
  );
}
