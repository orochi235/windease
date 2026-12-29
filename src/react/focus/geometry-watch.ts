import { composedContains, composedParent } from '../../view-dom.js';
import { watchAncestry } from './ancestry-watch.js';
import { ignoreMoves, listenForMoves } from './geometry-moves.js';

const CONTENTS = { attributes: true, childList: true, subtree: true };
const AROUND = { attributes: true, childList: true };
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
  resizeAncestors: boolean,
) {
  let document: Document | undefined;
  let window: (Window & typeof globalThis) | null | undefined;
  let scheduled: ReturnType<typeof bindWindow> | undefined;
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
    if (
      target === window ||
      target === document ||
      (window &&
        target instanceof window.Element &&
        (composedContains(shell, target) || composedContains(target, shell)))
    )
      schedule();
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
      mutations = window?.MutationObserver ? new window.MutationObserver(onDomChange) : undefined;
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
      boundaries = nextBoundaries;
      ancestors = nextAncestors;
      mutations?.disconnect();
      mutations?.observe(shell, CONTENTS);
      for (const boundary of boundaries) mutations?.observe(boundary, CONTENTS);
      for (const ancestor of ancestors)
        if (!boundaries.has(ancestor)) mutations?.observe(ancestor, AROUND);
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
  const onDomChange = () => {
    ancestry.sync();
    follow();
    schedule();
  };
  const ancestry = watchAncestry(shell, onDomChange);
  follow();
  return {
    update(nextBoundaries: ReadonlySet<Node>, nextBoxes: ReadonlySet<Element> = EMPTY) {
      // The measurement already read the pending attribute changes.
      mutations?.takeRecords();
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
