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

/** Name a story's tab list from its group or a short sample of its visible labels. */
export function tabListName(title: unknown, tabs: StackModel['tabs']): string {
  if (typeof title === 'string' && title.trim()) return title;
  const names = tabs
    .slice(0, 3)
    .map((tab) => tab.title)
    .join(', ');
  if (!names) return 'Tabs';
  return tabs.length > 3 ? `${names} and ${tabs.length - 3} more` : names;
}
