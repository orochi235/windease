import { createContext } from 'react';
import type { DragController } from '../../dnd/DragController.js';
import type { TouchHoldOptions } from '../../dnd/touchHold.js';

/** Raw drag-controller context. Prefer {@link useDragController}. */
export const DragContext = createContext<DragController | null>(null);

/** Pixels a press travels before it becomes a drag, unless a `DragProvider` says otherwise. */
export const DEFAULT_DRAG_THRESHOLD = 4;

/** The nearest `DragProvider`'s `dragThreshold`. */
export const DragThresholdContext = createContext(DEFAULT_DRAG_THRESHOLD);

/** How long a `touchScroll: 'hold'` press holds still, and how far it may drift. */
export type TouchHoldTiming = Pick<TouchHoldOptions, 'delay' | 'slop'>;

/** The nearest `DragProvider`'s `touchHold`. */
export const DragTouchHoldContext = createContext<TouchHoldTiming>({});
