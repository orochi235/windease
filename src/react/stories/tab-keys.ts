import type { KeyboardEvent } from 'react';

/**
 * Selects and focuses the tab a key on a tablist moves to. It counts from the
 * tab holding focus, not the selected one: a click in Safari selects a tab
 * without focusing it.
 */
export function moveTab(event: KeyboardEvent<HTMLElement>, vertical = false): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const from = tabs.indexOf(event.target as HTMLElement);
  if (from === -1) return;
  let to: number;
  if (event.key === (vertical ? 'ArrowDown' : 'ArrowRight')) to = (from + 1) % tabs.length;
  else if (event.key === (vertical ? 'ArrowUp' : 'ArrowLeft'))
    to = (from - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') to = 0;
  else if (event.key === 'End') to = tabs.length - 1;
  else return;
  event.preventDefault();
  const tab = tabs[to];
  tab?.click();
  tab?.focus();
  // Focus alone leaves a tab that is partly in view where it is.
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
