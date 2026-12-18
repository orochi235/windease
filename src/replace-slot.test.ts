import { expect, it } from 'vitest';
import { asNodeId, createNode, floatingStrategy, Store, stripStrategy } from './index.js';

const id = asNodeId;
function build() {
  const s = new Store();
  s.registerNode(
    createNode({ id: id('z'), kind: 'zone', container: { strategyId: 'floating', config: {} } }),
  );
  for (const n of ['a', 'b', 'f', 'g']) {
    s.registerNode(
      createNode({
        id: id(n),
        kind: 'panel',
        parentId: id('z'),
        ...(n === 'f' || n === 'g'
          ? { placement: { floating: true }, hints: { preferredSize: { w: 40, h: 30 } } }
          : {}),
      }),
    );
    s.showNode(id(n));
  }
  s.setContainerState(id('z'), {
    at: {
      f: { x: 0, y: 0, anchor: 'top-left', anchorTo: 'b' },
      g: { x: 0, y: 0, anchor: null, fill: 'b' },
    },
  });
  return s;
}
const lay = (s: Store) => {
  const strategy = floatingStrategy(stripStrategy as never);
  const z = s.truth.getNode(id('z'))!;
  const items = s.truth.getChildren(id('z')).map((n) => ({
    id: n.id,
    hints: n.hints,
    placement: n.membership!.placement,
  }));
  return strategy.layout({
    items: items as never,
    container: { w: 400, h: 200 },
    state: z.container!.state as never,
    options: { axis: 'x', fill: true, snap: 'fill' },
  }).placements;
};
// Nothing renames the pane in another child's `anchorTo` or `fill`. These pass once `renameChild` does
// (docs/superpowers/specs/2026-12-18-replace-in-slot-design.md); drop the `.fails` then.
it.fails.each(['stack', 'split'])(
  '%s keeps what was anchored to, or filling, the replaced pane',
  (how) => {
    const s = build();
    const before = lay(s);
    s.registerNode(createNode({ id: id('n'), kind: 'panel', parentId: id('z') }));
    s.showNode(id('n'));
    if (how === 'stack') s.stackNodes(id('n'), id('b'), { id: id('w') });
    else s.splitInto(id('n'), id('b'), { id: id('w'), axis: 'x', edge: 'end' });
    const after = lay(s);
    expect(after.get('f')).toEqual(before.get('f'));
    expect(after.get('g')).toEqual(before.get('g'));
  },
);
