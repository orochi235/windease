import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import type { TouchScrollMode } from '../../container-config.js';
import type { NodeId } from '../../index.js';
import { useDragHandle } from './useDragHandle.js';
import { bindGripDisplay } from './useReorderSources.js';

/** Props for {@link DragHandle}. */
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
   *  that element `touch-action: none` to make a swipe there drag. */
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
  const grip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = grip.current;
    if (!element || !claimsTouch) return;
    return bindGripDisplay(element);
  }, [claimsTouch]);
  const gripStyle: CSSProperties = {
    touchAction: claimsTouch ? 'none' : undefined,
    ...style,
    ...(claimsTouch && style?.display === 'inline' ? { display: 'inline-block' } : {}),
  };
  return (
    <div
      className={className}
      style={enabled ? gripStyle : { display: 'contents', ...style }}
      data-node-container={ownsChildren ? nodeId : undefined}
      {...handlers}
      ref={claimsTouch ? grip : handlers.ref}
    >
      {children}
    </div>
  );
}
