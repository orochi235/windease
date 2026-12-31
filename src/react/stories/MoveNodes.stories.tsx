export default { title: 'Store/Moving several nodes' };

import type { Story } from '@ladle/react';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  GeometryProvider,
  Provider,
  StrategyRegistryProvider,
  useStore,
} from '../index.js';
import '../styles.css';
import './policies.css';

const STRATEGIES = { strip: stripStrategy as never };

const ROOT = asNodeId('root');
const SRC = asNodeId('src');
const DST = asNodeId('dock');

const SOURCE_PANES: Array<[NodeId, string]> = [
  [asNodeId('alpha'), 'Alpha'],
  [asNodeId('bravo'), 'Bravo'],
  [asNodeId('charlie'), 'Charlie'],
  [asNodeId('delta'), 'Delta'],
];

/** `root` › (`src` with four panes, `dock` with one). `src` auto-unsplits. */
function makeStore(locked: boolean): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: ROOT,
      container: { strategyId: 'strip', config: { axis: 'x', fill: true, gap: 8, padding: 8 } },
    }),
  );
  s.showNode(ROOT);
  for (const zone of [SRC, DST]) {
    s.registerNode(
      createNode({
        kind: 'zone',
        id: zone,
        parentId: ROOT,
        container: { strategyId: 'strip', config: { axis: 'y', fill: true, gap: 6, padding: 6 } },
      }),
    );
    s.showNode(zone);
  }
  s.setAutoUnsplit(SRC, true);
  for (const [id, title] of SOURCE_PANES) {
    s.registerNode(createNode({ kind: 'panel', id, parentId: SRC, meta: { title } }));
    s.showNode(id);
  }
  const docked = asNodeId('echo');
  s.registerNode(createNode({ kind: 'panel', id: docked, parentId: DST, meta: { title: 'Echo' } }));
  s.showNode(docked);
  if (locked) s.setLock(asNodeId('charlie'), { move: true });
  return s;
}

function Pane({
  id,
  title,
  picked,
  disabled,
  onToggle,
}: {
  id: NodeId;
  title: string;
  picked: boolean;
  disabled: boolean;
  onToggle: (id: NodeId) => void;
}) {
  return (
    <div className={picked ? 'pol-pane pol-pane--picked' : 'pol-pane'}>
      <header className="pol-pane__title">
        <label>
          <input
            type="checkbox"
            checked={picked}
            disabled={disabled}
            data-testid={`pick-${id}`}
            onChange={() => onToggle(id)}
          />{' '}
          {title}
        </label>
      </header>
      <div className="pol-pane__body">{String(id)}</div>
    </div>
  );
}

function Order({ parentId, label }: { parentId: NodeId; label: string }) {
  const store = useStore();
  const read = useCallback(
    () => store.getContainerView(parentId)?.childOrder.join(' ') ?? '(gone)',
    [store, parentId],
  );
  const subscribe = useCallback((fn: () => void) => store.subscribe(fn), [store]);
  const order = useSyncExternalStore(subscribe, read, read);
  return (
    <p className="pol-readout">
      {label}: <code data-testid={`order-${parentId}`}>{order}</code>
    </p>
  );
}

function Board({
  label,
  note,
  batch,
  picked,
  moved,
  selectionFixed,
  onToggle,
  onMoved,
}: {
  label: string;
  note: string;
  batch: boolean;
  picked: ReadonlySet<string>;
  moved: boolean;
  selectionFixed: boolean;
  onToggle: (id: NodeId) => void;
  onMoved: () => void;
}) {
  const store = useStore();
  const [failure, setFailure] = useState<{ picked: ReadonlySet<string>; message: string } | null>(
    null,
  );
  const error = failure?.picked === picked ? failure.message : null;
  const chrome: ChromeMap = useMemo(() => {
    const map: ChromeMap = {
      zone: ({ node }) => (
        <div className="mv-zone">
          <header className="mv-zone__title">{String(node.id)}</header>
          <Container parentId={node.id} chrome={map} />
        </div>
      ),
      panel: ({ node }) => (
        <Pane
          id={node.id}
          title={String(node.meta?.title ?? node.id)}
          picked={picked.has(String(node.id))}
          disabled={selectionFixed}
          onToggle={onToggle}
        />
      ),
    };
    return map;
  }, [picked, selectionFixed, onToggle]);

  const canMove = store.getChildren(SRC).some(({ id }) => picked.has(id));

  const run = () => {
    const ids = store
      .getChildren(ROOT)
      .flatMap((node) => (node.container ? store.getChildren(node.id) : [node]))
      .map((node) => node.id)
      .filter((id) => picked.has(id));
    setFailure(null);
    try {
      if (batch) {
        store.moveNodes(ids, DST, 0);
      } else {
        store.transact(() => {
          for (const id of ids) store.moveNode(id, DST, 0);
        }, 'loop');
      }
      onMoved();
    } catch (e) {
      setFailure({ picked, message: e instanceof Error ? `${e.name}: ${e.message}` : String(e) });
    }
  };

  return (
    <section className="pol-column">
      <header className="pol-column__header">
        {label}
        <span className="pol-column__note">{note}</span>
      </header>
      <div className="pol-frame">
        <Container parentId={ROOT} chrome={chrome} viewport={{ w: 460, h: 320 }} />
      </div>
      <div className="pol-toolbar">
        <button
          type="button"
          data-testid={`move-${batch ? 'batch' : 'loop'}`}
          disabled={moved || !canMove}
          onClick={run}
        >
          Move selection to the top of Dock
        </button>
      </div>
      <Order parentId={SRC} label="src" />
      <Order parentId={DST} label="dock" />
      {error === null ? null : (
        <p className="pol-readout" data-testid={`error-${batch ? 'batch' : 'loop'}`}>
          <code>{error}</code>
        </p>
      )}
    </section>
  );
}

/** Each board moves once per reset, and the selection holds still from the first
 *  move on, so both always run the same nodes from the same tree. */
export const OneBatchVersusALoop: Story = () => {
  const [locked, setLocked] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [loopStore, batchStore] = useMemo(() => {
    void generation;
    return [makeStore(locked), makeStore(locked)];
  }, [locked, generation]);
  const [loopMoved, setLoopMoved] = useState(false);
  const [batchMoved, setBatchMoved] = useState(false);
  const selectionFixed = loopMoved || batchMoved;
  const reset = () => {
    setLoopMoved(false);
    setBatchMoved(false);
    setGeneration((g) => g + 1);
  };
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(['alpha', 'bravo', 'charlie']),
  );
  const onToggle = (id: NodeId) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(String(id))) next.delete(String(id));
      else next.add(String(id));
      return next;
    });
  };

  return (
    <StrategyRegistryProvider strategies={STRATEGIES}>
      <div className="pol-toolbar">
        <label>
          <input
            type="checkbox"
            checked={locked}
            data-testid="lock-charlie"
            onChange={(e) => {
              setLocked(e.currentTarget.checked);
              setPicked(new Set(['alpha', 'bravo', 'charlie']));
              reset();
            }}
          />{' '}
          Charlie is locked against <code>move</code>
        </label>
        <button type="button" onClick={reset}>
          Reset
        </button>
      </div>
      <div className="pol-row" key={generation}>
        <Provider store={loopStore}>
          <GeometryProvider>
            <Board
              label="A loop"
              note="moveNode ×n in one transact"
              batch={false}
              picked={picked}
              moved={loopMoved}
              selectionFixed={selectionFixed}
              onToggle={onToggle}
              onMoved={() => setLoopMoved(true)}
            />
          </GeometryProvider>
        </Provider>
        <Provider store={batchStore}>
          <GeometryProvider>
            <Board
              label="One batch"
              note="moveNodes"
              batch={true}
              picked={picked}
              moved={batchMoved}
              selectionFixed={selectionFixed}
              onToggle={onToggle}
              onMoved={() => setBatchMoved(true)}
            />
          </GeometryProvider>
        </Provider>
      </div>
      <div className="pol-prose">
        <p>
          Both boards hold the same tree and the same selection, and both move it to the{' '}
          <em>top</em> of the dock — index 0. The left board loops <code>moveNode</code> inside one{' '}
          <code>transact</code>; the right calls <code>moveNodes</code> once.
        </p>
        <p>
          Both buttons take the picked panes in tree order: Src panes before Dock panes. The loop
          inserts each pane at 0, reversing the run. The batch resolves one insertion point and
          keeps the run in order. With the starting selection, that puts{' '}
          <code>charlie bravo alpha</code> at the front of Dock in the loop and{' '}
          <code>alpha bravo charlie</code> in the batch. Pick Echo too and it joins the run, first
          in the loop result and last in the batch result.
        </p>
        <p>
          Pick all four Src panes to see when Src dissolves. The loop settles after each move. When
          only Delta remains, Src dissolves and lifts Delta into the root before its move to Dock.
          The batch settles once, after all four panes have moved. Auto-unsplit dissolves a source
          with exactly one child, so the batch leaves an empty Src.
        </p>
        <p>
          Each board moves once; press Reset to change the selection or run them again. Locking
          Charlie resets both boards too, so lock it and press both buttons again. Both throw and
          both boards stay as they were: the batch checks every lock before it moves anything, and
          the loop has moved Alpha and Bravo by the time it meets Charlie, so <code>transact</code>{' '}
          undoes them.
        </p>
      </div>
    </StrategyRegistryProvider>
  );
};
