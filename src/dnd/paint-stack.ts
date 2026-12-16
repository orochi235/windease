import type { NodeId } from '../node.js';
import { composedParent } from '../view-dom.js';

type HitRoot = { elementsFromPoint(x: number, y: number): Element[] };

/**
 * Of `ids`, the one whose element is drawn on top at client point `(x, y)`:
 * the first in the browser's paint stack there that is, or holds, the hit.
 * Elements with `pointer-events: none` are not in that stack. Undefined when
 * no element answers, or the environment does no hit testing.
 */
export function topmostAt(
  ids: readonly NodeId[],
  x: number,
  y: number,
  elementOf: (id: NodeId) => Element | null,
): NodeId | undefined {
  const owners = new Map<Element, NodeId>();
  for (const id of ids) {
    const el = elementOf(id);
    if (el) owners.set(el, id);
  }
  const first = owners.keys().next().value;
  if (!first) return undefined;
  // Targets inside one shadow root hit-test there; a document-level stack
  // would report only the host.
  const roots = new Set([...owners.keys()].map((el) => el.getRootNode?.()));
  const shared = roots.size === 1 ? (roots.values().next().value as unknown) : undefined;
  const root = (
    shared && typeof (shared as Partial<HitRoot>).elementsFromPoint === 'function'
      ? shared
      : first.ownerDocument
  ) as Partial<HitRoot> | null;
  if (typeof root?.elementsFromPoint !== 'function') return undefined;
  for (const hit of root.elementsFromPoint(x, y)) {
    for (let el: Element | null = hit; el; el = composedParent(el)) {
      const id = owners.get(el);
      if (id !== undefined) return id;
    }
  }
  return undefined;
}
