export default { title: 'Resting pointer' };

import type { Story } from '@ladle/react';
import { useMemo, useState } from 'react';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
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

const STRATEGIES = { strip: stripStrategy as never };

const TRAY = asNodeId('tray');
const BINS = ['Red', 'Green', 'Blue'].map((name) => ({ name, id: asNodeId(name.toLowerCase()) }));

function makeStore(): Store {
  const s = new Store();
  const config = { axis: 'y', gap: 6, padding: 6 };
  for (const id of [TRAY, ...BINS.map((bin) => bin.id)]) {
    s.registerNode(createNode({ id, kind: 'zone', container: { strategyId: 'strip', config } }));
    s.showNode(id);
  }
  for (const title of ['Alpha', 'Bravo', 'Charlie']) {
    const id = asNodeId(title.toLowerCase());
    const placement = { size: 32 };
    s.registerNode(createNode({ id, kind: 'panel', parentId: TRAY, placement, meta: { title } }));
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
