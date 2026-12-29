import { composedContains, composedParent } from '../../view-dom.js';
import { watchAncestry } from './ancestry-watch.js';
import { ignoreMoves, listenForMoves } from './geometry-moves.js';

import { AROUND, CONTENTS, watchSurroundings } from './surroundings.js';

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
  }: { resizeAncestors?: boolean; scrollAncestors?: boolean },
) {
  let document: Document | undefined;
  let window: (Window & typeof globalThis) | null | undefined;
  let scheduled: ReturnType<typeof bindWindow> | undefined;
  let watched = new Map<Node, MutationObserverInit>();
  let mutations: MutationObserver | undefined;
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
    mutations?.disconnect();
    resizes?.disconnect();
    if (window) ignoreMoves(window, onMove);
    window?.removeEventListener('resize', schedule);
    for (const boundary of boundaries) {
      ignoreMoves(boundary, onMove);
      boundary.removeEventListener('slotchange', onDomChange);
    }
    if (scrollAncestors)
      for (const ancestor of ancestors) ancestor.removeEventListener('scroll', schedule);
    boundaries.clear();
    ancestors.clear();
    boxes.clear();
    scheduled?.release();
  };
  const follow = (surroundingsChanged = false) => {
    const adopted = document !== shell.ownerDocument;
    if (adopted) {
      unbind();
      document = shell.ownerDocument;
      window = document.defaultView;
      scheduled = window ? bindWindow(window) : undefined;
      mutations = window?.MutationObserver ? new window.MutationObserver(onMutations) : undefined;
      resizes = window?.ResizeObserver ? new window.ResizeObserver(schedule) : undefined;
      if (window) listenForMoves(window, onMove);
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
      surroundingsChanged ||
      !sameMembers(boundaries, nextBoundaries) ||
      !sameMembers(ancestors, nextAncestors)
    ) {
      for (const boundary of boundaries) {
        if (nextBoundaries.has(boundary)) continue;
        ignoreMoves(boundary, onMove);
        boundary.removeEventListener('slotchange', onDomChange);
      }
      for (const boundary of nextBoundaries) {
        if (boundaries.has(boundary)) continue;
        listenForMoves(boundary, onMove);
        boundary.addEventListener('slotchange', onDomChange);
      }
      if (scrollAncestors) {
        for (const ancestor of ancestors)
          if (!nextAncestors.has(ancestor)) ancestor.removeEventListener('scroll', schedule);
        for (const ancestor of nextAncestors)
          if (!ancestors.has(ancestor)) ancestor.addEventListener('scroll', schedule);
      }
      boundaries = nextBoundaries;
      ancestors = nextAncestors;
      mutations?.disconnect();
      watched = new Map([[shell, CONTENTS]]);
      for (const boundary of boundaries) watched.set(boundary, CONTENTS);
      watchSurroundings(watched, shell);
      for (const [target, options] of watched) mutations?.observe(target, options);
    }
    if (resizes) {
      const nextBoxes = new Set(measuredBoxes);
      nextBoxes.add(shell);
      if (resizeAncestors) for (const ancestor of ancestors) nextBoxes.add(ancestor);
      for (const box of boxes) if (!nextBoxes.has(box)) resizes.unobserve(box);
      // Re-observing an unchanged target schedules a measurement forever.
      for (const box of nextBoxes) if (!boxes.has(box)) resizes.observe(box);
      boxes = nextBoxes;
    }
  };
  const changesSurroundings = (records: MutationRecord[]) =>
    records.some(({ type, target }) => type === 'childList' && watched.get(target) === AROUND);
  const onDomChange = () => {
    ancestry.sync();
    follow();
    schedule();
  };
  const onMutations = (records: MutationRecord[]) => {
    const surroundingsChanged = changesSurroundings(records);
    if (ancestry.sync() || surroundingsChanged || document !== shell.ownerDocument)
      follow(surroundingsChanged);
    schedule();
  };
  const ancestry = watchAncestry(shell, onDomChange);
  follow();
  return {
    update(nextBoundaries: ReadonlySet<Node>, nextBoxes: ReadonlySet<Element> = EMPTY) {
      // The measurement already read the pending attribute changes.
      const records = mutations?.takeRecords();
      const surroundingsChanged = records !== undefined && changesSurroundings(records);
      if (
        !surroundingsChanged &&
        document === shell.ownerDocument &&
        sameMembers(measuredBoundaries, nextBoundaries) &&
        sameMembers(measuredBoxes, nextBoxes)
      )
        return;
      measuredBoundaries = nextBoundaries;
      measuredBoxes = nextBoxes;
      follow(surroundingsChanged);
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
