import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { accessibleName } from './name.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

describe('accessibleName', () => {
  it('uses meta.title when present', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: id('p'), meta: { title: 'Logs' } }),
    );
    expect(accessibleName(s.published, id('p'))).toBe('Logs');
  });

  it('falls back to kind plus a one-based index', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('a'), parentId: id('z') }));
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('b'), parentId: id('z') }));
    expect(accessibleName(s.published, id('b'))).toBe('panel 2');
  });

  it('looks up the ordinal inside an empty-string parent id', () => {
    const s = new Store();
    s.registerNode(createNode({ id: id(''), container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ kind: 'panel', id: id('a'), parentId: id('') }));
    expect(accessibleName(s.published, id('a'))).toBe('panel 1');
    expect(accessibleName(s.truth, id('a'))).toBe('panel 1');
  });

  it('falls back when a title is entirely whitespace', () => {
    const s = new Store();
    s.registerNode(createNode({ kind: 'panel', id: id('p'), meta: { title: '  	 ' } }));
    expect(accessibleName(s.published, id('p'))).toBe('panel 1');
  });

  it('falls back to the id when there is no kind', () => {
    const s = new Store();
    s.registerNode(createNode({ focus: true, id: id('solo') }));
    expect(accessibleName(s.published, id('solo'))).toBe('solo');
  });

  it('names a pane by its id for a subscriber told of its destruction', () => {
    const store = new Store();
    const parent = id('source');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.showNode(parent);
    const editor = createNode({ id: id('editor'), kind: 'panel', parentId: parent });
    store.registerNode(editor);
    store.showNode(editor.id);
    expect(accessibleName(store.published, editor.id)).toBe('panel 1');
    const names: string[] = [];
    editor.lifecycle.subscribe((state) => {
      if (state === 'destroyed') {
        names.push(
          accessibleName(store.published, editor.id),
          accessibleName(store.truth, editor.id),
        );
      }
    });

    store.unregisterNode(editor.id);

    expect(names).toEqual(['editor', 'editor']);
  });
});
