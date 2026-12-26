import { createContext } from 'react';
import type { NodeId } from '../../index.js';

export interface FocusBinding {
  /** True while the adapter is writing DOM focus from model focus; the
   *  `focusin` this causes must be ignored or the two directions oscillate. */
  applying: { current: boolean };
  observeScope: (element: Element) => () => void;
  /**
   * Who carries `tabIndex 0` when model focus is absent or outside the
   * visible subtree.
   */
  entryId: NodeId | null | undefined;
  entryElement: HTMLElement | null;
}

export const FocusBindingContext = createContext<FocusBinding | null>(null);
