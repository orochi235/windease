import { composedContains, composedParent } from '../../view-dom.js';
import { watchAncestry } from './ancestry-watch.js';
import { watchFocusStyles } from './focus-style-watch.js';
import { addResizePath } from './resize-path.js';

const EMPTY = new Set<never>();

function sameMembers<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size !== b.size) return false;
  for (const member of a) if (!b.has(member)) return false;
  return true;
}

/** Follow the document and rendered branches that can move or hide a geometry shell. */
export function watchGeometryShell(
  shell: Element,
  bindWindow: (window: Window) => { schedule(): void; release(): void },
  {
    resizeAncestors = false,
    scrollAncestors = false,
    deferStyles = false,
  }: { resizeAncestors?: boolean; scrollAncestors?: boolean; deferStyles?: boolean },
) {
  let document: Document | undefined;
  let window: (Window & typeof globalThis) | null | undefined;
  let scheduled: ReturnType<typeof bindWindow> | undefined;
  let styles: ReturnType<typeof watchFocusStyles> | undefined;
  let resizes: ResizeObserver | undefined;
  let measuredBoundaries: ReadonlySet<Node> = EMPTY;
  let measuredBoxes: ReadonlySet<Element> = EMPTY;
  let ancestors = new Set<Element>();
  let boundaries = new Set<Node>();
  let boxes = new Set<Element>();

  const schedule = () => scheduled?.schedule();
  const onMove = (event: Event) => {
    const target = event.composedPath()[0] ?? event.target;
    if (target === window || target === document) {
      schedule();
      return;
    }
    if (!target || !('nodeType' in target) || target.nodeType !== 1) return;
    // An adopted node keeps the prototype from its original window.
    const element = target as Element;
    if (scrollAncestors && event.type === 'scroll' && ancestors.has(element)) return;
    if (composedContains(shell, element) || composedContains(element, shell)) schedule();
  };
  const unbind = () => {
    styles?.stop();
    resizes?.disconnect();
    if (window) window.removeEventListener('scroll', onMove, true);
    window?.removeEventListener('resize', schedule);
    for (const boundary of boundaries) {
      boundary.removeEventListener('scroll', onMove, true);
    }
    if (scrollAncestors)
      for (const ancestor of ancestors) ancestor.removeEventListener('scroll', schedule);
    boundaries.clear();
    ancestors.clear();
    boxes.clear();
    scheduled?.release();
  };
  const follow = () => {
    const adopted = document !== shell.ownerDocument;
    if (adopted) {
      unbind();
      document = shell.ownerDocument;
      window = document.defaultView;
      scheduled = window ? bindWindow(window) : undefined;
      styles = watchFocusStyles(document, onStyleChange, deferStyles);
      resizes = window?.ResizeObserver ? new window.ResizeObserver(schedule) : undefined;
      if (window) window.addEventListener('scroll', onMove, { capture: true, passive: true });
      window?.addEventListener('resize', schedule, { passive: true });
    }
    const nextBoundaries = new Set(measuredBoundaries);
    const nextAncestors = new Set<Element>();
    for (let element: Element | null = shell; element; element = composedParent(element)) {
      if (element !== shell) nextAncestors.add(element);
      const root = element.getRootNode();
      if ('host' in root) nextBoundaries.add(root);
    }
    if (
      adopted ||
      !sameMembers(boundaries, nextBoundaries) ||
      !sameMembers(ancestors, nextAncestors)
    ) {
      for (const boundary of boundaries) {
        if (nextBoundaries.has(boundary)) continue;
        boundary.removeEventListener('scroll', onMove, true);
      }
      for (const boundary of nextBoundaries) {
        if (boundaries.has(boundary)) continue;
        boundary.addEventListener('scroll', onMove, { capture: true, passive: true });
      }
      if (scrollAncestors) {
        for (const ancestor of ancestors)
          if (!nextAncestors.has(ancestor)) ancestor.removeEventListener('scroll', schedule);
        for (const ancestor of nextAncestors)
          if (!ancestors.has(ancestor)) ancestor.addEventListener('scroll', schedule);
      }
      boundaries = nextBoundaries;
      ancestors = nextAncestors;
      const trees = new Set<ShadowRoot>();
      for (const boundary of boundaries) {
        const tree = boundary.getRootNode();
        if ('host' in tree) trees.add(tree as ShadowRoot);
      }
      styles?.follow(trees);
    }
    if (resizes) {
      const nextBoxes = new Set(measuredBoxes);
      addResizePath(
        nextBoxes,
        shell,
        resizeAncestors ? undefined : (composedParent(shell) ?? undefined),
      );
      for (const box of boxes) if (!nextBoxes.has(box)) resizes.unobserve(box);
      // Re-observing an unchanged target schedules a measurement forever.
      for (const box of nextBoxes) if (!boxes.has(box)) resizes.observe(box);
      boxes = nextBoxes;
    }
  };
  const onDomChange = () => {
    ancestry.sync();
    follow();
    schedule();
  };
  const onStyleChange = (topologyChanged: boolean) => {
    if (topologyChanged) onDomChange();
    else schedule();
  };
  const ancestry = watchAncestry(shell, onDomChange);
  follow();
  return {
    update(nextBoundaries: ReadonlySet<Node>, nextBoxes: ReadonlySet<Element> = EMPTY) {
      if (
        document === shell.ownerDocument &&
        sameMembers(measuredBoundaries, nextBoundaries) &&
        sameMembers(measuredBoxes, nextBoxes)
      )
        return;
      measuredBoundaries = nextBoundaries;
      measuredBoxes = nextBoxes;
      follow();
    },
    sync() {
      if (ancestry.sync() || document !== shell.ownerDocument) follow();
    },
    stop() {
      ancestry.stop();
      unbind();
    },
  };
}
