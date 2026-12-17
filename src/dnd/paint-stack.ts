import type { NodeId } from '../node.js';
import { composedParent } from '../view-dom.js';

type HitRoot = (Document | ShadowRoot) & {
  elementsFromPoint?(x: number, y: number): Element[];
};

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
  const shadows = new Map<Element, ShadowRoot>();
  for (const id of ids) {
    const element = elementOf(id);
    if (!element) continue;
    if (!owners.has(element)) owners.set(element, id);
    for (let parent: Element | null = element; parent; parent = composedParent(parent)) {
      const root = parent.getRootNode?.();
      if (root && 'host' in root) {
        const shadow = root as ShadowRoot;
        shadows.set(shadow.host, shadow);
      }
    }
  }
  const first = owners.keys().next().value;
  if (!first) return undefined;
  const shared = first.getRootNode?.() as HitRoot | undefined;
  const root =
    typeof shared?.elementsFromPoint === 'function' &&
    [...owners.keys()].every((element) => element.getRootNode?.() === shared)
      ? shared
      : first.ownerDocument;
  const visited = new Set<HitRoot>();
  const match = (scope: HitRoot): NodeId | undefined => {
    if (visited.has(scope)) return undefined;
    visited.add(scope);
    for (const hit of scope.elementsFromPoint?.(x, y) ?? []) {
      if ('host' in scope && !withinShadow(hit, scope.host)) continue;
      const shadow = shadows.get(hit);
      if (shadow) {
        const inner = match(shadow);
        if (inner !== undefined) return inner;
      }
      for (let element: Element | null = hit; element; element = composedParent(element)) {
        const id = owners.get(element);
        if (id !== undefined) return id;
      }
    }
    return undefined;
  };
  return root ? match(root) : undefined;
}

function withinShadow(hit: Element, host: Element): boolean {
  for (let parent = composedParent(hit); parent; parent = composedParent(parent)) {
    if (parent === host) return true;
  }
  return false;
}
