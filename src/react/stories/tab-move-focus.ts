import { createContext, type RefObject, useCallback, useContext } from 'react';
import type { NodeId } from '../../index.js';
import { useStore } from '../index.js';

export const TabMoveFocusScope = createContext<RefObject<HTMLElement | null> | null>(null);

type GripRef = (element: HTMLButtonElement | null) => (() => void) | undefined;

/** Restore focus after a committed reparent replaces the focused tab. */
export function useMovedTabRef(id: NodeId, parentId: NodeId, bindGrip?: GripRef): GripRef {
  const scope = useContext(TabMoveFocusScope);
  const store = useStore();
  return useCallback(
    (element) => {
      if (!element) return;
      const release = bindGrip?.(element);
      return () => {
        release?.();
        const doc = element.ownerDocument;
        if (doc.activeElement !== element) return;
        queueMicrotask(() => {
          if (element.isConnected || doc.activeElement !== doc.body) return;
          const membership = store.truth.getNode(id)?.membership;
          if (!membership || membership.parentId === parentId) return;
          const escaped = CSS.escape(id);
          const target =
            membership.placement.floating === true
              ? `[data-affordance-hit="floating:drag:${escaped}"]`
              : `[data-story-tab="${escaped}"]`;
          scope?.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
        });
      };
    },
    [bindGrip, id, parentId, scope, store],
  );
}
