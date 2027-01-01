import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContainerHost } from '../../container-host/index.js';
import { DragController } from '../../dnd/DragController.js';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
import { coreOf } from '../../store/core.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { DragContext } from './DragContext.js';
import {
  type DropPreviewState,
  previewInLayout,
  splitPreviewPane,
  splitPreviewStyle,
  type SplitPreviewMode,
  useDropPreview,
} from './useDropPreview.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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

function Probe({
  id,
  seen,
  mode = 'layout',
}: {
  id: NodeId;
  seen: Map<NodeId, DropPreviewState>;
  mode?: SplitPreviewMode;
}) {
  seen.set(id, useDropPreview(id, mode));
  return null;
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/** `h` › `m` › `t` › [`a`, `b`], with `p` dragged from `o` and `h` resolving a split onto `a`. */
async function nestedSplit(mode: SplitPreviewMode = 'layout', hovered = H) {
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
  controller.registerDropTarget(hovered, element(400, 100), {
    splits: true,
    getDropIntent: () => ({ kind: 'split', ontoId: A, edge: 'start', axis: 'x' }),
  });
  const seen = new Map<NodeId, DropPreviewState>();
  const tree = () => (
    <Provider store={store}>
      <DragContext.Provider value={controller}>
        {[H, M, T, O].map((id) => (
          <Probe
            key={id}
            id={id}
            seen={seen}
            mode={id === hovered ? mode : mode === 'layout' ? 'none' : 'layout'}
          />
        ))}
      </DragContext.Provider>
    </Provider>
  );
  const view = render(tree());
  const rerender = () => act(async () => view.rerender(tree()));
  await act(async () => {
    controller.tryBegin(P);
    controller.updateHoverByPoint(10, 10);
  });
  await settle();
  return { store, controller, seen, pane, rerender };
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

it.each(['element', 'none'] as const)(
  'applies the hovered host’s %s mode to the whole split route',
  async (mode) => {
    const { seen } = await nestedSplit(mode);
    expect(seen.get(T)).toMatchObject({
      drawSplit: mode === 'element' ? { ontoId: A } : null,
      laidOut: false,
      preview: undefined,
    });
    for (const id of [H, M]) expect(seen.get(id)?.preview).toBeUndefined();
  },
);

it.each(['layout', 'element'] as const)(
  'removes a %s split shade after a stationary trial refuses',
  async (mode) => {
    const { store, controller, seen } = await nestedSplit(mode, T);
    expect(seen.get(T)?.drawSplit).toMatchObject({ ontoId: A });
    await act(async () => store.setLock(A, { move: true }));
    await settle();
    expect(seen.get(T)).toMatchObject({ drawSplit: null, preview: undefined, laidOut: false });
    act(() => controller.drop());
    expect(store.truth.getParent(P)?.id).toBe(O);
  },
);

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

it('hands no preview for an accepted hover the engine has no trial of', async () => {
  const store = new Store();
  for (const id of [T, O]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  }
  for (const [id, parentId] of [
    [A, T],
    [B, T],
    [P, O],
  ] as const) {
    store.registerNode(createNode({ id, parentId }));
    store.showNode(id);
  }
  const controller = new DragController(store, () => stripStrategy as never);
  controller.registerDropTarget(T, element(400, 100), { getInsertionIndex: () => 1 });
  // An accepted hover whose trial the engine could not hand on, as when a host's policy throws.
  Object.defineProperty(controller, 'previewOutcome', { get: () => undefined });
  const seen = new Map<NodeId, DropPreviewState>();
  render(
    <Provider store={store}>
      <DragContext.Provider value={controller}>
        <Probe id={T} seen={seen} />
      </DragContext.Provider>
    </Provider>,
  );
  await act(async () => {
    controller.tryBegin(P);
    controller.updateHoverByPoint(10, 10);
  });
  await settle();
  expect(controller.state()?.hover).toMatchObject({ targetId: T, accepted: true });
  const handed = seen.get(T)?.preview;
  expect(handed).toBeUndefined();
  // Handed on, it would read as set by hand, and the host would run the drop's trial itself.
  const host = new ContainerHost(store, T, new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 400, h: 100 });
  host.setPreview(handed ? previewInLayout(handed, null) : null);
  expect(host.layout().isPreview).toBe(false);
  host.destroy();
});

it('keeps one preview across renders until the hover or the store changes', async () => {
  const { store, seen, pane, rerender } = await nestedSplit();
  const before = seen.get(T)?.preview;
  expect(before).toBeDefined();
  await rerender();
  expect(seen.get(T)?.preview).toBe(before);
  await act(async () => pane(asNodeId('n'), T));
  await settle();
  expect(seen.get(T)?.preview).not.toBe(before);
  expect(seen.get(T)?.preview?.screen.outcome?.version).toBe(coreOf(store).version);
});

it('settles while an animation moves the hovered container between two commits', async () => {
  const store = new Store();
  for (const id of [T, O]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    store.showNode(id);
  }
  store.registerNode(createNode({ id: P, parentId: O }));
  store.showNode(P);
  const controller = new DragController(store, () => stripStrategy as never);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <DragContext.Provider value={controller}>
          <Container parentId={T} chrome={() => null} viewport={{ w: 400, h: 100 }} />
        </DragContext.Provider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const box = container.querySelector<HTMLElement>(`[data-node-container="${T}"]`);
  if (!box) throw new Error('no container box');
  // WebKit advances a running animation within one task, so every read finds the box elsewhere.
  let reads = 0;
  box.getBoundingClientRect = () => new DOMRect(-0.01 * ++reads, 0, 400, 100);
  await act(async () => {
    controller.tryBegin(P);
    controller.updateHoverByPoint(10, 10);
  });
  await settle();
  expect(controller.state()?.hover).toMatchObject({ targetId: T, accepted: true });
  expect(errors).not.toHaveBeenCalled();
  expect(container.querySelector(`[data-node-container="${T}"]`)).toBe(box);
  act(() => controller.cancel());
});

it('draws the full incoming split placement for an empty source ID', () => {
  const sourceId = asNodeId('');
  const placements = new Map([
    [sourceId, { x: 0, y: 0, w: 40, h: 80, z: 2 }],
    [A, { x: 40, y: 0, w: 60, h: 80, z: 1 }],
  ]);
  const state: DropPreviewState = {
    drawSplit: { ontoId: A, edge: 'start', axis: 'x' },
    preview: undefined,
    sourceId,
    laidOut: true,
  };
  expect(splitPreviewPane(placements, state, true)).toBe(sourceId);
  expect(splitPreviewStyle(placements, state)).toMatchObject({ left: 0, width: 40, zIndex: 2 });
});
