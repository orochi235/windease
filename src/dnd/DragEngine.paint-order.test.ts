import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type ScreenRectInput, Store } from '../index.js';
import { DragEngine, type DropTarget } from './DragEngine/index.js';

const CARD: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };
const at = (rect: ScreenRectInput): DropTarget => ({ bounds: () => rect, depth: () => 3 });

function board(): Store {
  const s = new Store();
  for (const id of ['back', 'front', 'hand'])
    s.registerNode(
      createNode({ id: asNodeId(id), container: { strategyId: 'stack', config: {} } }),
    );
  s.registerNode(createNode({ id: asNodeId('aura'), parentId: asNodeId('hand') }));
  return s;
}

describe('DragEngine paint order', () => {
  it('gives an equal-depth overlap to the target the host says is on top', () => {
    const topmost = vi.fn(() => asNodeId('front'));
    const e = new DragEngine(board(), { topmost });
    e.addDropTarget(asNodeId('back'), at(CARD));
    e.addDropTarget(asNodeId('front'), at({ ...CARD, x: 50 }));
    e.tryBegin(asNodeId('aura'));

    e.updateHoverByPoint(70, 50);
    expect(e.state()?.hover?.targetId).toBe('front');
    expect(topmost).toHaveBeenCalledWith(['back', 'front'], { x: 70, y: 50 });

    // Off the overlap nothing ties, so the host is not asked.
    topmost.mockClear();
    e.updateHoverByPoint(20, 50);
    expect(e.state()?.hover?.targetId).toBe('back');
    expect(topmost).not.toHaveBeenCalled();
  });

  it('keeps registration order when the host has no answer', () => {
    const e = new DragEngine(board(), { topmost: () => undefined });
    e.addDropTarget(asNodeId('back'), at(CARD));
    e.addDropTarget(asNodeId('front'), at(CARD));
    e.tryBegin(asNodeId('aura'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe('back');
  });
});
