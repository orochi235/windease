import { createContext } from 'react';

/**
 * True while this container or an ancestor resizes, through its final paint.
 * Nested panes update together with the box that holds them.
 */
export const ResizeGestureContext = createContext(false);
