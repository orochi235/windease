export default { title: 'Split operation' };

import type { Story } from '@ladle/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  createNode,
  gridStrategy,
  type NodeId,
  NoSpaceError,
  type SplitStrict,
  Store,
  stripStrategy,
} from '../../index.js';
import { fitsWithin } from '../../layout/pack.js';
import { layoutContextOf, layoutInput, layoutRow } from '../../layout-node-adapter.js';
import { strategyOptions } from '../../same-config.js';
import {
  type ChromeMap,
  Container,
  type ContainerLayout,
  Provider,
  StrategyRegistryProvider,
} from '../index.js';
import './windease.css';

const STRATEGIES = {
  strip: stripStrategy as never,
  grid: gridStrategy as never,
};

const ROOT = asNodeId('root');
/** The floor a split keeps every pane above, on both axes, with the box checked. */
const FLOOR = 120;
/** The same floor unchecked: a split that went through always shows its pane. */
const VISIBLE_FLOOR = 24;

function RecordLayout({
  id,
  layout,
  layouts,
}: {
  id: NodeId;
  layout: ContainerLayout;
  layouts: Map<NodeId, ContainerLayout>;
}) {
  useLayoutEffect(() => {
    layouts.set(id, layout);
    return () => {
      layouts.delete(id);
    };
  }, [id, layout, layouts]);
  return null;
}

export const SplitAndUnsplit: Story = () => {
  const store = useMemo(() => {
    const s = new Store();
    // fill: true — strip's default sizes hintless children to zero, which is
    // right for a toolbar but collapses a split pane to nothing.
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', gap: 6, fill: true } },
        id: ROOT,
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: ROOT,
        meta: { title: 'p1' },
      }),
    );
    s.showNode(asNodeId('p1'));
    return s;
  }, []);

  // The store has no id generator, so a consumer mints its own. A counter is
  // all it takes; the ids just have to be unique and stable.
  const counter = useRef(1);
  const layouts = useMemo(() => new Map<NodeId, ContainerLayout>(), []);
  const [groups, setGroups] = useState<NodeId[]>([]);
  const [autoUnsplit, setAutoUnsplit] = useState(false);
  const [strict, setStrict] = useState(false);
  const [wholeRow, setWholeRow] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  /** Runs one split of `id`, showing a refusal instead of throwing it at React. */
  const attempt = (id: NodeId, candidates: NodeId[], run: (strict: SplitStrict) => void) => {
    // Strict splits use the slot and viewport this board laid out, in layout pixels.
    const parent = store.truth.getParent(id);
    const layout = parent && layouts.get(parent.id);
    const slot = layout?.placements.get(id);
    const floor = strict ? FLOOR : VISIBLE_FLOOR;
    const limit: SplitStrict = {
      size: { w: slot?.w ?? 0, h: slot?.h ?? 0 },
      minSize: { w: floor, h: floor },
      ...(wholeRow && layout?.viewport ? { rowSize: layout.viewport } : {}),
    };
    try {
      store.transact(() => {
        // An earlier split left its own floor on the pane, and the box may have changed since.
        store.setHints(id, { minSize: limit.minSize });
        run(limit);
      });
      const created = candidates.filter((id) => store.truth.getNode(id)?.container);
      if (autoUnsplit && created.length > 0) {
        store.transact(() => {
          for (const id of created) store.setAutoUnsplit(id, true);
        });
      }
      setGroups([...groups, ...created]);
      setRefused(null);
    } catch (e) {
      if (!(e instanceof NoSpaceError)) throw e;
      setRefused(e.message);
    }
  };
  const mintPanel = (): NodeId => {
    counter.current += 1;
    return asNodeId(`p${counter.current}`);
  };
  const mintGroup = (): NodeId => asNodeId(`g${counter.current}`);

  // Split the last panel in the tree, so repeated clicks nest.
  const panels = [...store.truth.nodes.values()].filter((node) => !node.container);
  const target = () => panels.at(-1)?.id ?? asNodeId('p1');
  const lastGroup = groups.filter((id) => store.truth.getNode(id)?.container).at(-1);

  const updateAutoUnsplit = (enabled: boolean) => {
    store.transact(() => {
      for (const id of groups) {
        if (store.truth.getNode(id)?.container) store.setAutoUnsplit(id, enabled);
      }
    });
    setAutoUnsplit(enabled);
  };

  const splitX = () => {
    const id = target();
    const groupId = mintGroup();
    attempt(id, [groupId], (strict) =>
      store.split(id, {
        direction: 'x',
        groupId,
        newIds: [mintPanel()],
        strict,
      }),
    );
  };
  const splitY = () => {
    const id = target();
    const groupId = mintGroup();
    attempt(id, [groupId], (strict) =>
      store.split(id, { direction: 'y', groupId, newIds: [mintPanel()], strict }),
    );
  };
  const splitBoth = () => {
    const id = target();
    const groupId = mintGroup();
    const cols = [asNodeId(`${groupId}-c0`), asNodeId(`${groupId}-c1`)];
    attempt(id, [...cols, groupId], (strict) =>
      store.split(id, {
        direction: 'both',
        into: [2, 2],
        groupIds: [groupId, ...cols],
        newIds: [mintPanel(), mintPanel(), mintPanel()],
        strict,
      }),
    );
  };
  const splitGrid = () => {
    const id = target();
    const groupId = mintGroup();
    attempt(id, [groupId], (strict) =>
      store.split(id, {
        direction: 'grid',
        into: 4,
        cols: 2,
        groupId,
        newIds: [mintPanel(), mintPanel(), mintPanel()],
        strict,
      }),
    );
  };
  const syncGroups = () => {
    setGroups(groups.filter((id) => store.truth.getNode(id)?.container));
    setRefused(null);
  };
  const unsplit = () => {
    if (lastGroup === undefined) return;
    const parent = store.truth.getParent(lastGroup);
    if (!parent?.container) return;
    const viewport = layouts.get(parent.id)?.viewport ?? { w: 0, h: 0 };
    const { config, strategyId } = parent.container;
    const strategy = strategyId === 'grid' ? gridStrategy : stripStrategy;
    const context = layoutContextOf(store, parent);
    try {
      store.transact(() => {
        store.unsplit(lastGroup);
        const row = layoutRow(store.truth, parent.id, context);
        const options = strategyOptions(config);
        const layout = strategy.layout(
          layoutInput(row, context, { container: viewport, options, state: undefined }),
        );
        const { overflow, placements } = layout;
        if (overflow && (overflow.w > 0 || overflow.left)) {
          throw new NoSpaceError(
            lastGroup,
            'unsplit',
            'x',
            viewport.w + overflow.w + (overflow.left ?? 0),
            viewport.w,
          );
        }
        if (overflow && (overflow.h > 0 || overflow.top)) {
          throw new NoSpaceError(
            lastGroup,
            'unsplit',
            'y',
            viewport.h + overflow.h + (overflow.top ?? 0),
            viewport.h,
          );
        }
        for (const item of row.items) {
          const rect = placements.get(item.id);
          if (!rect) {
            throw new NoSpaceError(
              lastGroup,
              'unsplit',
              'y',
              row.items.length,
              placements.size,
              'panes',
            );
          }
          const min = item.hints?.minSize;
          if (min && !fitsWithin(min.w, rect.w)) {
            throw new NoSpaceError(lastGroup, 'unsplit', 'x', min.w, rect.w);
          }
          if (min && !fitsWithin(min.h, rect.h)) {
            throw new NoSpaceError(lastGroup, 'unsplit', 'y', min.h, rect.h);
          }
        }
      });
      syncGroups();
    } catch (e) {
      if (!(e instanceof NoSpaceError)) throw e;
      setRefused(e.message);
    }
  };
  const removePane = () => {
    if (panels.length < 2) return;
    store.unregisterNode(target());
    syncGroups();
  };

  const chrome: ChromeMap = useMemo(
    () => ({
      // A group is itself a container, so its children need their own
      // layout pass — recurse with a nested Container, as RecursiveZones does.
      group: ({ node }) => (
        <Container
          parentId={node.id}
          chrome={chrome}
          className="windease-zone story-split-group"
          affordances
          settleMs={0}
          overlay={(layout) => <RecordLayout id={node.id} layout={layout} layouts={layouts} />}
        />
      ),
      panel: ({ node }) => (
        <div className="windease-panel">
          <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
        </div>
      ),
    }),
    [layouts],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="story-split-controls">
          <button type="button" data-testid="split-x" onClick={splitX}>
            split x
          </button>
          <button type="button" data-testid="split-y" onClick={splitY}>
            split y
          </button>
          <button type="button" data-testid="split-both" onClick={splitBoth}>
            split both
          </button>
          <button type="button" data-testid="split-grid" onClick={splitGrid}>
            split grid
          </button>
          <button
            type="button"
            data-testid="unsplit"
            onClick={unsplit}
            disabled={lastGroup === undefined}
          >
            unsplit
          </button>
          <button
            type="button"
            data-testid="remove-pane"
            onClick={removePane}
            disabled={panels.length < 2}
          >
            remove last pane
          </button>
          <label>
            <input
              type="checkbox"
              checked={autoUnsplit}
              onChange={(event) => updateAutoUnsplit(event.target.checked)}
            />{' '}
            auto-unsplit
          </label>
          <label>
            <input
              type="checkbox"
              data-testid="strict"
              checked={strict}
              onChange={(e) => setStrict(e.target.checked)}
            />{' '}
            refuse panes under {FLOOR}px, not {VISIBLE_FLOOR}px
          </label>
          <label>
            <input
              type="checkbox"
              data-testid="whole-row"
              checked={wholeRow}
              onChange={(e) => setWholeRow(e.target.checked)}
            />{' '}
            splits along the row take room from the whole row
          </label>
        </div>
        <p className="story-split-refused" data-testid="split-refused" role="status">
          {refused ?? ''}
        </p>
        <div className="story-split-host">
          <Container
            parentId={ROOT}
            chrome={chrome}
            className="windease-zone"
            affordances
            settleMs={0}
            overlay={(layout) => <RecordLayout id={ROOT} layout={layout} layouts={layouts} />}
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
