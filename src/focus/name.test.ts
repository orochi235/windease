import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { accessibleName, announcementName } from './name.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

describe('accessibleName', () => {
  it('uses meta.title when present', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: id('p'), meta: { title: 'Logs' } }),
    );
    expect(accessibleName(s, id('p'))).toBe('Logs');
  });

  it('falls back to kind plus a one-based index', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('a'), parentId: id('z') }));
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('b'), parentId: id('z') }));
    expect(accessibleName(s, id('b'))).toBe('panel 2');
  });

  it('looks up the ordinal inside an empty-string parent id', () => {
    const s = new Store();
    s.registerNode(createNode({ id: id(''), container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ kind: 'panel', id: id('a'), parentId: id('') }));
    expect(accessibleName(s, id('a'))).toBe('panel 1');
    expect(announcementName(s, id('a'))).toBe('panel 1');
  });

  it('falls back when a title is entirely whitespace', () => {
    const s = new Store();
    s.registerNode(createNode({ kind: 'panel', id: id('p'), meta: { title: '  	 ' } }));
    expect(accessibleName(s, id('p'))).toBe('panel 1');
  });

  it('falls back to the id when there is no kind', () => {
    const s = new Store();
    s.registerNode(createNode({ focus: true, id: id('solo') }));
    expect(accessibleName(s, id('solo'))).toBe('solo');
  });

  it('falls back to a pane’s id while a move leaves it without an ordinal', () => {
    const store = new Store();
    for (const group of ['source', 'destination']) {
      store.registerNode(
        createNode({ id: id(group), container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id(group));
    }
    const editor = id('editor');
    store.registerNode(createNode({ id: editor, kind: 'panel', parentId: id('source') }));
    store.showNode(editor);
    const names: string[] = [];
    store.events.on('node.transitioned', (event) => {
      if (event.id === editor && event.machine === 'transit' && event.to === 'claiming') {
        names.push(accessibleName(store, editor));
      }
    });
    store.moveNode(editor, id('destination'));
    expect(names).toEqual(['editor']);
    expect(accessibleName(store, editor)).toBe('panel 1');
  });
});
