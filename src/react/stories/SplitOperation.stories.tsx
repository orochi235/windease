export default { title: 'Split operation' };

import type { Story } from '@ladle/react';
import { useMemo, useRef, useState } from 'react';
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
import { type ChromeMap, Container, Provider, StrategyRegistryProvider } from '../index.js';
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

/** What a strict split needs that the store has no way to know: how big the
 *  node is right now. A story is a DOM host, so it measures. */
function strictFor(id: NodeId, floor: number): SplitStrict {
  const box = document.querySelector(`[data-node="${id}"]`)?.getBoundingClientRect();
  return { size: { w: box?.width ?? 0, h: box?.height ?? 0 }, minSize: { w: floor, h: floor } };
}

/** The room the row holding `id` lays out in. */
function rowSizeOf(parentId: NodeId | undefined): Pick<SplitStrict, 'rowSize'> {
  const row = document.querySelector(
    `[data-node-container="${parentId}"][data-node-container-root]`,
  );
  return row ? { rowSize: { w: row.clientWidth, h: row.clientHeight } } : {};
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
  const [groups, setGroups] = useState<NodeId[]>([]);
  const [autoUnsplit, setAutoUnsplit] = useState(false);
  const [strict, setStrict] = useState(false);
  const [wholeRow, setWholeRow] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  /** Runs one split of `id`, showing a refusal instead of throwing it at React. */
  const attempt = (id: NodeId, candidates: NodeId[], run: (strict: SplitStrict) => void) => {
    const limit = {
      ...strictFor(id, strict ? FLOOR : VISIBLE_FLOOR),
      ...(wholeRow ? rowSizeOf(store.truth.getParent(id)?.id) : {}),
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
    store.unsplit(lastGroup);
    syncGroups();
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
        />
      ),
      panel: ({ node }) => (
        <div className="windease-panel">
          <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
        </div>
      ),
    }),
    [],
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
            take room from the whole row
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
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
