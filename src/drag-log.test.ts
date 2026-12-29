import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { createDragLog, dragPanes, handOff, logPlacement, undoDrag } from './drag-log.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';

describe('controlled drag history', () => {
  it.each([false, true])(
    'bounds declined handoffs and restores a late answer (alternating: %s)',
    (alternating) => {
      const store = new Store();
      const parentId = asNodeId('parent');
      const id = asNodeId('controlled');
      store.registerNode(
        createNode({
          kind: 'zone',
          id: parentId,
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.registerNode(
        createNode({ kind: 'panel', id, parentId, placement: { size: { w: 100 } } }),
      );
      const node = store.truth.getNode(id)!;
      const before = node.membership!.placement;
      const log = createDragLog();
      for (let i = 0; i < 100; i++) {
        const patch = { size: { w: alternating && i % 2 === 0 ? 92 : 108 } };
        logPlacement(log, id, node.lifecycle, before, patch, {
          handoff: handOff(store, node, patch),
          hold: false,
        });
      }
      expect(log[dragPanes].get(id)?.placement.get('size')?.handoffs).toHaveLength(
        alternating ? 2 : 1,
      );
      store.patchPlacement(id, { size: { w: 110 } });
      expect(undoDrag(store, parentId, log)).toBe(true);
      expect(store.truth.getNode(id)?.membership?.placement).toEqual(before);
    },
  );
});
