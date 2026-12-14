import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { pageStrategy } from '../layout/page.js';
import { stripStrategy } from '../layout/strip/index.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { recordEvents } from '../test-utils/record-events.js';
import { chooseSuccessor } from './successor.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

function row(children: string[], options?: ConstructorParameters<typeof Store>[0]): Store {
  const s = new Store(options);
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  for (const c of children) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    s.showNode(id(c));
  }
  return s;
}

describe('focus successor', () => {
  function assignedPage(options?: ConstructorParameters<typeof Store>[0]) {
    const s = row(['editor', 'archive', 'preview'], options);
    s.setStrategy(id('z'), 'page');
    s.updateContainerConfig(id('z'), { mode: 'assigned', inner: { fill: true } });
    s.patchPlacement(id('archive'), { page: 1 });
    const host = new ContainerHost(
      s,
      id('z'),
      new Map([['page', pageStrategy(stripStrategy) as never]]),
    );
    host.setViewport({ w: 300, h: 200 });
    return { s, host };
  }

  it.each(['hide', 'close'] as const)(
    'keeps successor focus on the assigned page after %s',
    (operation) => {
      const { s, host } = assignedPage();
      try {
        expect(host.layout().placements.has(id('archive'))).toBe(false);
        const editor = id('editor');
        s.focusNode(editor);
        expect(chooseSuccessor(s, editor)).toBe(id('preview'));
        if (operation === 'hide') s.hideNode(editor);
        else s.unregisterNode(editor);
        expect(s.focusedIdTruth).toBe(id('preview'));
      } finally {
        host.destroy();
      }
    },
  );

  it('rejects an off-page policy answer while the strategy is active', () => {
    const { s, host } = assignedPage({ successorPolicy: () => id('archive') });
    try {
      s.focusNode(id('editor'));
      s.hideNode(id('editor'));
      expect(s.focusedIdTruth).toBe(id('preview'));
    } finally {
      host.destroy();
    }
  });

  it('uses flow siblings without applying the assigned page filter', () => {
    const { s, host } = assignedPage();
    try {
      s.setHints(id('z'), { render: 'flow' });
      s.focusNode(id('editor'));
      s.hideNode(id('editor'));
      expect(s.focusedIdTruth).toBe(id('archive'));
    } finally {
      host.destroy();
    }
  });
  it('moves focus to the next sibling when the focused node is destroyed', () => {
    const s = row(['a', 'b', 'c']);
    s.focusNode(id('b'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('b'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([
      { from: id('b'), to: id('c'), reason: 'destroyed' },
    ]);
    rec.stop();
  });

  it('falls back to the previous sibling when the focused node was last', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('b'));
    s.unregisterNode(id('b'));
    expect(s.focusedId).toBe(id('a'));
  });

  it('reports null when nothing is left to focus', () => {
    const s = row(['a']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('a'));
    expect(s.focusedId).toBeNull();
    expect(rec.of('focus.successor')).toEqual([{ from: id('a'), to: null, reason: 'destroyed' }]);
    rec.stop();
  });

  it('hiding the focused node picks a successor with reason hidden', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'focus.successor');
    s.hideNode(id('a'));
    expect(s.focusedId).toBe(id('b'));
    expect(rec.of('focus.successor')).toEqual([{ from: id('a'), to: id('b'), reason: 'hidden' }]);
    rec.stop();
  });

  it('blurs the departing node when a successor takes over', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    s.hideNode(id('a'));
    expect(s.focusedId).toBe(id('b'));
    expect(s.getNode(id('a'))?.focus?.state).toBe('blurred');
    expect(s.getNode(id('b'))?.focus?.state).toBe('focused');
  });

  it('blurs the departing node when nothing succeeds it', () => {
    const s = row(['a']);
    s.focusNode(id('a'));
    s.hideNode(id('a'));
    expect(s.focusedId).toBeNull();
    expect(s.getNode(id('a'))?.focus?.state).toBe('blurred');
  });

  it('emits the departing blur before the successor focus', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'node.transitioned');
    s.hideNode(id('a'));
    expect(rec.of('node.transitioned').filter((e) => e.machine === 'focus')).toEqual([
      { id: id('a'), machine: 'focus', from: 'focused', to: 'blurred' },
      { id: id('b'), machine: 'focus', from: 'blurred', to: 'focused' },
    ]);
    rec.stop();
  });

  it.each(['hide', 'close'])('focuses the shown stack tab after %s', (operation) => {
    const s = row(['a', 'b', 'c']);
    s.setStrategy(id('z'), 'stack');
    s.updateContainerConfig(id('z'), { activeId: 'b', fallback: 'prev' });
    s.focusNode(id('b'));
    if (operation === 'hide') s.hideNode(id('b'));
    else s.unregisterNode(id('b'));
    expect(s.getContainerView(id('z'))?.config).toMatchObject({ activeId: 'a' });
    expect(s.focusedIdTruth).toBe(id('a'));
  });

  it('will not select a still-visible pane inside a hidden group', () => {
    const s = nested({ successorPolicy: () => id('g2') });
    s.hideNode(id('g'));
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(s.focusedIdTruth).toBe(id('c'));
  });

  it('ignores a remembered pane that has already moved to another branch', () => {
    const s = row(['peer']);
    const group = id('group');
    const remembered = id('remembered');
    const departing = id('departing');
    s.registerNode(
      createNode({
        id: group,
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(group);
    for (const child of [remembered, departing]) {
      s.registerNode(createNode({ id: child, parentId: group, focus: true }));
      s.showNode(child);
    }
    s.focusNode(remembered);
    s.focusNode(id('peer'));
    const answers: (NodeId | null)[] = [];
    // The synchronous move event precedes cleanup of the old parent's memory.
    s.events.on('node.moved', () => answers.push(chooseSuccessor(s, departing)));
    s.moveNode(remembered, id('z'));
    expect(answers).toEqual([group]);
  });

  it('does not fire on an explicit focusNode', () => {
    const s = row(['a', 'b']);
    const rec = recordEvents(s, 'focus.successor');
    s.focusNode(id('a'));
    s.focusNode(id('b'));
    expect(rec.of('focus.successor')).toEqual([]);
    rec.stop();
  });
});

/** zone `z` › [`a`, group `g` › [`g1`, `g2`], `c`], every node shown. */
function nested(policy?: ConstructorParameters<typeof Store>[0]): Store {
  const s = new Store(policy);
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  s.registerNode(createNode({ kind: 'panel', focus: true, id: id('a'), parentId: id('z') }));
  s.registerNode(
    createNode({
      kind: 'group',
      container: { strategyId: 'strip', config: {} },
      id: id('g'),
      parentId: id('z'),
    }),
  );
  for (const c of ['g1', 'g2']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('g') }));
  }
  s.registerNode(createNode({ kind: 'panel', focus: true, id: id('c'), parentId: id('z') }));
  for (const n of ['z', 'a', 'g', 'g1', 'g2', 'c']) s.showNode(id(n));
  return s;
}

describe('focus successor when a container holding focus departs', () => {
  it('moves focus out of a destroyed container, announcing it', () => {
    const s = nested();
    s.focusNode(id('g1'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([
      { from: id('g1'), to: id('c'), reason: 'destroyed' },
    ]);
    rec.stop();
  });

  it('moves focus out of a hidden container rather than leaving it off screen', () => {
    const s = nested();
    s.focusNode(id('g2'));
    const rec = recordEvents(s, 'focus.successor');
    s.hideNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([{ from: id('g2'), to: id('c'), reason: 'hidden' }]);
    rec.stop();
  });

  it("does not pick the parent's remembered child from inside the departing subtree", () => {
    const s = nested();
    s.unregisterNode(id('c'));
    s.focusNode(id('g1'));
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('a'));
  });

  it('overrides a policy answer that lies inside the departing subtree', () => {
    const s = nested({ successorPolicy: () => id('g2') });
    s.focusNode(id('g1'));
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
  });
});

describe('focus successor fallback to the first leaf', () => {
  it('can focus an empty visible container in another root', () => {
    const s = row(['old']);
    const dock = id('dock');
    s.registerNode(
      createNode({ id: dock, focus: true, container: { strategyId: 'strip', config: {} } }),
    );
    s.showNode(dock);
    s.focusNode(id('old'));
    s.unregisterNode(id('old'));
    expect(s.focusedIdTruth).toBe(dock);
  });

  it('descends into a root that was never shown, as navigation does', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r1') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('x'), parentId: id('r1') }));
    s.showNode(id('x'));
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r2') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('y'), parentId: id('r2') }));
    s.showNode(id('y'));
    s.focusNode(id('x'));
    s.unregisterNode(id('x'));
    expect(s.focusedId).toBe(id('y'));
  });
});
