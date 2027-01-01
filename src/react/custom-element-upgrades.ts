import { trace } from '../index.js';

interface UpgradeWatcher {
  refresh(): void;
  /** The waiting sets it is in, each until its element is defined. */
  joined: Set<Set<UpgradeWatcher>>;
}
const pendingUpgrades = new WeakMap<CustomElementRegistry, Map<string, Set<UpgradeWatcher>>>();

/**
 * Run `update` when a custom element it walked is defined. The upgrade can attach a shadow root
 * and bring its own `:host` display, and a MutationObserver reports neither.
 */
export function watchUpgrades(view: Window | null, update: () => void) {
  const watcher: UpgradeWatcher = { refresh: update, joined: new Set() };
  let current = new Set<Set<UpgradeWatcher>>();
  return {
    see(element: Element): void {
      const name = element.localName.includes('-') ? element.localName : element.getAttribute('is');
      if (!name) return;
      const scoped = (
        element as Element & {
          customElementRegistry?: CustomElementRegistry | null;
        }
      ).customElementRegistry;
      const elements = scoped === undefined ? view?.customElements : scoped;
      if (!elements || elements.get(name)) return;
      const names = pendingUpgrades.get(elements) ?? new Map<string, Set<UpgradeWatcher>>();
      pendingUpgrades.set(elements, names);
      let watchers = names.get(name);
      if (!watchers) {
        const waiting = new Set<UpgradeWatcher>();
        watchers = waiting;
        names.set(name, waiting);
        elements.whenDefined(name).then(
          () => {
            names.delete(name);
            trace('dnd', `<${name}> defined, refreshing ${waiting.size} watchers`);
            // Emptied as it goes, so a refresh that disposes a later watcher still skips it.
            for (const settled of waiting) {
              waiting.delete(settled);
              settled.joined.delete(waiting);
              settled.refresh();
            }
          },
          // A name no element can be defined under, such as `is="Bad Name"`.
          () => {
            names.delete(name);
            for (const settled of waiting) settled.joined.delete(waiting);
            waiting.clear();
          },
        );
      }
      watchers.add(watcher);
      current.add(watchers);
    },
    settled(): void {
      for (const waiting of watcher.joined) {
        if (!current.has(waiting)) waiting.delete(watcher);
      }
      const previous = watcher.joined;
      watcher.joined = current;
      current = previous;
      current.clear();
    },
    dispose(): void {
      for (const waiting of watcher.joined) waiting.delete(watcher);
      watcher.joined.clear();
    },
  };
}
