import { describe, expect, it } from 'vitest';
import { requestClose } from './close.js';
import { createNode } from './constructors.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';

const A = asNodeId('a');

function store(): { s: Store; heard: unknown[] } {
  const s = new Store();
  s.registerNode(createNode({ kind: 'window', id: A }));
  const heard: unknown[] = [];
  s.events.on('node.closeRequested', (e) => heard.push(e));
  return { s, heard };
}

describe('requestClose', () => {
  it('emits the request for a visible node and leaves it as it was', () => {
    const { s, heard } = store();
    s.showNode(A);
    expect(requestClose(s, A)).toBe(true);
    expect(heard).toEqual([{ id: 'a', parentId: null }]);
    expect(s.getNode(A)?.lifecycle.state).toBe('visible');
  });

  it('refuses a node that is not showing, or not there', () => {
    const { s, heard } = store();
    expect(requestClose(s, A)).toBe(false);
    expect(requestClose(s, asNodeId('nope'))).toBe(false);
    expect(heard).toEqual([]);
  });

  it('refuses a second close immediately after the first hides the node', () => {
    const clock = new FakeClock();
    const s = new Store({ throttle: { dwell: { lifecycle: 100 } }, clock });
    s.registerNode(createNode({ id: A }));
    s.showNode(A);
    s.flushNow();
    s.events.on('node.closeRequested', () => s.hideNode(A));
    expect(requestClose(s, A)).toBe(true);
    expect(s.getNode(A)?.lifecycle.state).toBe('visible');
    expect(requestClose(s, A)).toBe(false);
  });

  it('refuses a node removed before the next store notification', () => {
    const s = new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    s.registerNode(createNode({ id: A }));
    s.showNode(A);
    s.flushNow();
    s.unregisterNode(A);
    expect(s.getNode(A)?.lifecycle.state).toBe('visible');
    expect(requestClose(s, A)).toBe(false);
  });

  it('refuses under lock.destroy or lock.hide, and not once locks are suspended', () => {
    const { s, heard } = store();
    s.showNode(A);
    s.setLock(A, { hide: true });
    expect(requestClose(s, A)).toBe(false);
    s.setLock(A, { hide: false, destroy: true });
    expect(requestClose(s, A)).toBe(false);
    expect(s.withLocksSuspended(() => requestClose(s, A))).toBe(true);
    expect(heard).toHaveLength(1);
  });

  it('checks live descendant locks before asking an unregister listener to close', () => {
    const s = new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    const nested = asNodeId('nested');
    const child = asNodeId('child');
    s.registerNode(createNode({ id: A, container: { strategyId: 'strip', config: {} } }));
    s.registerNode(
      createNode({ id: nested, parentId: A, container: { strategyId: 'strip', config: {} } }),
    );
    s.registerNode(createNode({ id: child, parentId: nested }));
    s.showNode(A);
    s.flushNow();
    s.setLock(child, { destroy: true });
    expect(s.getNode(child)?.lock?.destroy).toBeUndefined();
    const heard: unknown[] = [];
    s.events.on('node.closeRequested', ({ id }) => {
      heard.push(id);
      s.unregisterNode(id);
    });
    expect(requestClose(s, A)).toBe(false);
    expect(heard).toEqual([]);
    expect(s.truth.getNode(child)).toBeDefined();

    s.setLock(child, { destroy: false, hide: true });
    expect(requestClose(s, A)).toBe(true);
    expect(heard).toEqual([A]);
    expect(s.truth.getNode(A)).toBeUndefined();
    expect(s.truth.getNode(child)).toBeUndefined();
  });
});
