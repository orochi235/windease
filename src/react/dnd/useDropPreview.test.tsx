import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DragController } from '../../dnd/DragController.js';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
import { coreOf } from '../../store/core.js';
import { Provider } from '../Provider.js';
import { DragContext } from './DragProvider.js';
import { type DropPreviewState, useDropPreview } from './useDropPreview.js';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const H = asNodeId('h');
const M = asNodeId('m');
const T = asNodeId('t');
const O = asNodeId('o');
const A = asNodeId('a');
const B = asNodeId('b');
const P = asNodeId('p');

function element(w: number, h: number): Element {
  const el = document.createElement('div');
  document.body.append(el);
  el.getBoundingClientRect = () => new DOMRect(0, 0, w, h);
  return el;
}

function Probe({ id, seen }: { id: NodeId; seen: Map<NodeId, DropPreviewState> }) {
  seen.set(id, useDropPreview(id, 'layout'));
  return null;
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/** `h` › `m` › `t` › [`a`, `b`], with `p` dragged from `o` and `h` resolving a split onto `a`. */
async function nestedSplit() {
  const store = new Store();
  const container = (id: NodeId, parentId?: NodeId) => {
    store.registerNode(
      createNode({
        id,
        ...(parentId ? { parentId } : {}),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id);
  };
  const pane = (id: NodeId, parentId: NodeId) => {
    store.registerNode(createNode({ id, parentId }));
    store.showNode(id);
  };
  container(H);
  container(M, H);
  container(T, M);
  container(O);
  pane(A, T);
  pane(B, T);
  pane(P, O);
  const controller = new DragController(store, () => stripStrategy as never);
  controller.registerDropTarget(H, element(400, 100), {
    splits: true,
    getDropIntent: () => ({ kind: 'split', ontoId: A, edge: 'start', axis: 'x' }),
  });
  const seen = new Map<NodeId, DropPreviewState>();
  render(
    <Provider store={store}>
      <DragContext.Provider value={controller}>
        {[H, M, T, O].map((id) => (
          <Probe key={id} id={id} seen={seen} />
        ))}
      </DragContext.Provider>
    </Provider>,
  );
  await act(async () => {
    controller.tryBegin(P);
    controller.updateHoverByPoint(10, 10);
  });
  await settle();
  return { store, controller, seen, pane };
}

it('hands the trial to every host from a nested split target up to the hovered one', async () => {
  const { controller, seen } = await nestedSplit();
  expect(controller.state()?.hover).toMatchObject({ targetId: H, accepted: true });
  const outcomeAt = (id: NodeId) => seen.get(id)?.preview?.screen.outcome;
  for (const id of [H, M, T]) expect(outcomeAt(id)).toMatchObject({ targetId: T, hoveredId: H });
  expect(seen.get(T)).toMatchObject({ sourceId: P, drawSplit: { ontoId: A }, laidOut: true });
  expect(seen.get(M)).toMatchObject({ sourceId: undefined, drawSplit: null });
  expect(seen.get(O)?.preview).toBeUndefined();
});

it('hands a fresh trial once the store moves under a still pointer', async () => {
  const { store, seen, pane } = await nestedSplit();
  const before = seen.get(T)?.preview?.screen.outcome;
  expect(before?.version).toBe(coreOf(store).version);
  await act(async () => pane(asNodeId('n'), T));
  await settle();
  const after = seen.get(T)?.preview?.screen.outcome;
  expect(after?.version).toBe(coreOf(store).version);
  expect(after?.version).not.toBe(before?.version);
  expect(after?.reader.getChildren(T).map((node) => node.id)).toContain(asNodeId('n'));
});
