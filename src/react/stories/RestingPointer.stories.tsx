export default { title: 'Resting pointer' };

import type { Story } from '@ladle/react';
import { useMemo, useState } from 'react';
import {
  asNodeId,
  createNode,
  gridStrategy,
  type NodeId,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useDragState,
} from '../index.js';
import '../styles.css';
import './resting-pointer.css';

const STRATEGIES = { strip: stripStrategy as never, grid: gridStrategy as never };

const TRAY = asNodeId('tray');
const BINS = ['Red', 'Green', 'Blue'].map((name) => ({ name, id: asNodeId(name.toLowerCase()) }));

function makeStore(): Store {
  const s = new Store();
  const config = { axis: 'y', fill: true, gap: 6, padding: 6 };
  for (const id of [TRAY, ...BINS.map((bin) => bin.id)]) {
    s.registerNode(createNode({ id, kind: 'zone', container: { strategyId: 'strip', config } }));
    s.showNode(id);
  }
  for (const title of ['Alpha', 'Bravo', 'Charlie']) {
    const id = asNodeId(title.toLowerCase());
    s.registerNode(createNode({ id, kind: 'panel', parentId: TRAY, meta: { title } }));
    s.showNode(id);
  }
  return s;
}

const chrome: ChromeMap = {
  zone: ({ children }) => <>{children}</>,
  panel: ({ node }) => (
    <DragHandle nodeId={node.id} className="rp-parcel">
      {String(node.meta?.title)}
    </DragHandle>
  ),
};

function Bin({ id, name }: { id: NodeId; name: string }) {
  return (
    <section className={`rp-bin rp-bin--${id}`}>
      <header className="rp-bin__title">{name}</header>
      <Container parentId={id} chrome={chrome} className="rp-bin__body" />
    </section>
  );
}

function Readout() {
  const drag = useDragState();
  const over = drag?.hover?.targetId;
  return (
    <p className="rp-readout">
      Under the pointer:{' '}
      <output data-testid="rp-over">{drag ? (over ?? 'nothing') : 'no drag'}</output>
    </p>
  );
}

export const MovingTargets: Story = () => {
  const store = useMemo(() => makeStore(), []);
  const [running, setRunning] = useState(true);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="rp-tray">
            <Container parentId={TRAY} chrome={chrome} className="rp-bin__body" />
          </div>
          <div className="rp-track">
            <div className={`rp-belt${running ? ' rp-belt--running' : ''}`}>
              {BINS.map((bin) => (
                <Bin key={bin.id} {...bin} />
              ))}
            </div>
          </div>
          <label className="rp-option">
            <input
              type="checkbox"
              checked={running}
              onChange={(event) => setRunning(event.currentTarget.checked)}
            />
            Run the belt
          </label>
          <Readout />
          <p className="rp-hint">
            Drag a parcel over the belt and hold the pointer still. A CSS animation moves the bins,
            so nothing tells the page a different one has arrived, and each still lights up as it
            passes under the pointer. Release to drop into whichever is there.
          </p>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const SHELF = asNodeId('shelf');
const CRATE = asNodeId('crate');

function makeShelfStore(): Store {
  const s = new Store();
  const list = { axis: 'y', fill: true, gap: 6, padding: 6 };
  const zone = (id: NodeId, strategyId: string, config: object, parentId?: NodeId) => {
    const container = { strategyId, config: { ...config } };
    s.registerNode(createNode({ id, kind: 'zone', container, ...(parentId ? { parentId } : {}) }));
    s.showNode(id);
  };
  const parcel = (title: string, parentId: NodeId) => {
    const id = asNodeId(title.toLowerCase());
    s.registerNode(createNode({ id, kind: 'panel', parentId, meta: { title } }));
    s.showNode(id);
  };
  zone(TRAY, 'strip', list);
  zone(SHELF, 'grid', { cols: 2, gap: 8 });
  parcel('Alpha', TRAY);
  parcel('Bravo', TRAY);
  parcel('Xray', SHELF);
  parcel('Yankee', SHELF);
  zone(CRATE, 'strip', list, SHELF);
  parcel('Zulu', SHELF);
  parcel('Packed', CRATE);
  return s;
}

const shelfChrome: ChromeMap = {
  ...chrome,
  zone: ({ node }) => (
    <Container parentId={node.id} chrome={chrome} className="rp-bin__body rp-crate" />
  ),
};

/** A crate that a preview pushes under the resting pointer. */
export const DisplacedCrate: Story = () => {
  const store = useMemo(() => makeShelfStore(), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="rp-tray">
            <Container parentId={TRAY} chrome={chrome} className="rp-bin__body" />
          </div>
          <div className="rp-shelf">
            <Container parentId={SHELF} chrome={shelfChrome} className="rp-bin__body" />
          </div>
          <Readout />
          <p className="rp-hint">
            Drag a parcel over the lower right of Yankee and hold still. The shelf makes a third row
            for it, which slides the dashed crate under the pointer. The offer stays with the shelf,
            since the crate is only there because of the preview.
          </p>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
