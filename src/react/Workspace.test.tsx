import { act, fireEvent, render } from '@testing-library/react';
import { startTransition, Suspense, useState } from 'react';
import { expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store } from '../index.js';
import { Provider } from './Provider.js';
import { Workspace, WorkspaceRoot } from './Workspace.js';

const before = asNodeId('before');
const after = asNodeId('after');
const seam = { before, after, axis: 'x' } as const;

function makeStore() {
  const store = new Store();
  for (const id of [before, after]) {
    store.registerNode(createNode({ id, kind: 'zone' }));
    store.showNode(id);
  }
  return store;
}

it('holds the measured height when the workspace minimum is intrinsic', () => {
  const store = makeStore();
  const measureHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
  try {
    const { container } = render(
      <Provider store={store}>
        <Workspace style={{ minHeight: 'min-content' }}>
          <WorkspaceRoot id={before} />
        </Workspace>
      </Provider>,
    );
    const element = container.firstElementChild as HTMLElement;
    expect(element.style.minHeight).toBe('min-content');
    act(() => store.setHints(before, { zoom: true }));
    expect(element.style.minHeight).toBe('300px');
  } finally {
    measureHeight.mockRestore();
  }
});

it('dispatches a visible seam against its committed options during a suspended update', () => {
  const store = makeStore();
  const attempted = vi.fn();
  const pending = new Promise<void>(() => {});
  const measure = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return new DOMRect(this.getAttribute('data-workspace-root') === after ? 110 : 0, 0, 100, 100);
    });

  function Delay({ waiting }: { waiting: boolean }) {
    if (waiting) {
      attempted();
      throw pending;
    }
    return null;
  }

  function Fixture() {
    const [swap, setSwap] = useState(false);
    return (
      <Provider store={store}>
        <button type="button" onClick={() => startTransition(() => setSwap(true))}>
          Change sizing
        </button>
        <Suspense fallback={null}>
          <Workspace
            seams={[{ ...seam, sizes: swap ? 'after' : 'before' }]}
            affordances={({ affordance, dispatch }) => (
              <button
                type="button"
                onClick={() =>
                  dispatch({ affordanceId: affordance.id, kind: 'drag', payload: { dx: 10 } })
                }
              >
                Move seam
              </button>
            )}
          >
            <WorkspaceRoot id={before} />
            <WorkspaceRoot id={after} />
            <Delay waiting={swap} />
          </Workspace>
        </Suspense>
      </Provider>
    );
  }

  try {
    const { getByRole } = render(<Fixture />);
    fireEvent.click(getByRole('button', { name: 'Change sizing' }));
    expect(attempted).toHaveBeenCalled();
    fireEvent.click(getByRole('button', { name: 'Move seam' }));
    expect(store.getNodeTruth(before)?.hints?.size).toEqual({ w: 110 });
    expect(store.getNodeTruth(after)?.hints?.size).toBeUndefined();
  } finally {
    measure.mockRestore();
  }
});
