import type { NodeId } from '../../index.js';
import { type StackModel, useFocusedNode } from '../index.js';

/** The tab Tab reaches: the selected one, or the first while the stack previews a pane with no tab. */
export function tabStopOf({ tabs, activeId }: StackModel): NodeId | undefined {
  return tabs.some(({ id }) => id === activeId) ? activeId : tabs[0]?.id;
}

/** A tabpanel's `tabIndex`. `Container` makes the focused pane's wrapper a tab stop, so the panel inside yields. */
export function usePanelTabIndex(id: NodeId): 0 | -1 {
  return useFocusedNode()?.id === id ? -1 : 0;
}
