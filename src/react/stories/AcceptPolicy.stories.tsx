export default { title: 'Policies/Accept' };

import type { Story } from '@ladle/react';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { asNodeId, createNode, type Node, type NodeId, Store, stripStrategy } from '../../index.js';
import {
  type AcceptContext,
  DragHandle,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useDragState,
  useLayoutContext,
  useStore,
  Zone,
} from '../index.js';
import '../styles.css';
import './accept-policy.css';

const STRATEGIES = { strip: stripStrategy as never };

const STRICT = asNodeId('zone-strict');
const LENIENT = asNodeId('zone-lenient');
const REFUSING = asNodeId('zone-refusing');

const CONFIG = { axis: 'y', gap: 8, padding: 8, fill: true, maxItems: 2 };

type Seed = [id: NodeId, parentId: NodeId, title: string, kind?: string];

const PANES: Seed[] = [
  [asNodeId('strict-1'), STRICT, 'Alpha'],
  [asNodeId('strict-2'), STRICT, 'Bravo'],
  [asNodeId('lenient-1'), LENIENT, 'Charlie'],
  [asNodeId('refusing-1'), REFUSING, 'Echo'],
];

/** Accepts a third item where `maxItems: 2` would refuse, and defers on a
 *  fourth so the strategy gets the last word again. */
function acceptUpToThree(ctx: AcceptContext): boolean | undefined {
  return ctx.items.length <= 3 ? true : undefined;
}

/** The narrowing direction: refuses a drop the strategy has room for. */
function refuseEverything(): boolean {
  return false;
}

/** The panes are the store's, not the JSX's: a drop re-parents one, and a
 *  preset only renders the children it created itself. */
function useSeededPanes(store: Store, panes: readonly Seed[]): void {
  useEffect(() => {
    if (panes.some(([, parentId]) => !store.getNode(parentId))) return;
    for (const [id, parentId, title, kind = 'panel'] of panes) {
      if (store.getNode(id)) continue;
      store.registerNode(createNode({ kind, focus: true, id, parentId, meta: { title } }));
      store.showNode(id);
    }
  }, [store, panes]);
}

function renderPane(node: Node) {
  return (
    <DragHandle nodeId={node.id} className="ap-pane">
      <header className="ap-pane__title" data-testid={`pane-${node.id}`}>
        {String(node.meta?.title ?? node.id)}
        <span className="ap-pane__grip" aria-hidden="true">
          ⋮⋮
        </span>
      </header>
      <div className="ap-pane__body">Drag me across.</div>
    </DragHandle>
  );
}

/** Accepting a drop does not raise the cap: `strip` still lays out `maxItems`
 *  and reports the rest, which would otherwise just vanish. */
function Withheld({ zoneId, maxItems }: { zoneId: NodeId; maxItems: number | undefined }) {
  const store = useStore();
  const drag = useDragState();
  const { unplaced } = useLayoutContext();
  const hover = drag?.hover;
  const incoming = hover?.targetId === zoneId && hover.accepted ? hover : undefined;
  let withheld: readonly NodeId[] = unplaced;
  if (drag && incoming) {
    // Worked out from the drop, not the layout: a pane that would itself be
    // withheld gets no preview layout to read.
    const order = [...(store.getContainerView(zoneId)?.childOrder ?? [])].filter(
      (id) => id !== drag.draggingId,
    );
    order.splice(incoming.insertIndex ?? order.length, 0, drag.draggingId);
    withheld = (incoming.insertOrder ?? order).slice(maxItems ?? order.length);
  }
  if (withheld.length === 0) return null;
  const names = withheld.map((id) => String(store.getNode(id)?.meta?.title ?? id)).join(', ');
  return (
    <p className="ap-withheld" data-testid={`withheld-${zoneId}`}>
      {incoming ? 'Drop preview: ' : ''}withheld by <code>maxItems</code>: {names}
    </p>
  );
}

function Order({ zoneId }: { zoneId: NodeId }) {
  const store = useStore();
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const snapshot = useCallback(
    () => (store.getNode(zoneId)?.container?.childOrder ?? []).join(','),
    [store, zoneId],
  );
  const text = useSyncExternalStore(subscribe, snapshot, snapshot);
  return (
    <code className="ap-order__value" data-testid={`order-${zoneId}`}>
      {text || '(empty)'}
    </code>
  );
}

function AcceptZone({
  zoneId,
  label,
  note,
  acceptPolicy,
  config = CONFIG,
}: {
  zoneId: NodeId;
  label: string;
  note: string;
  acceptPolicy?: (ctx: AcceptContext) => boolean | undefined;
  config?: Record<string, unknown> & { maxItems?: number };
}) {
  const drag = useDragState();
  const hover = drag?.hover ?? null;
  const state = hover && hover.targetId === zoneId ? (hover.accepted ? 'accept' : 'reject') : null;

  return (
    <section className="ap-column">
      <header className="ap-column__header">
        {label}
        <span className="ap-column__note">{note}</span>
      </header>
      <div
        className={state ? `ap-frame ap-frame--${state}` : 'ap-frame'}
        data-testid={`frame-${zoneId}`}
      >
        <Zone
          id={zoneId}
          strategyId="strip"
          config={config}
          acceptsDrops
          className="ap-zone"
          data-testid={zoneId}
          renderImperative={renderPane}
          {...(acceptPolicy ? { acceptPolicy } : {})}
        >
          <Withheld zoneId={zoneId} maxItems={config.maxItems} />
        </Zone>
        {state && <span className="ap-verdict">{state === 'accept' ? 'Accepts' : 'Refuses'}</span>}
      </div>
      <p className="ap-order">
        childOrder: <Order zoneId={zoneId} />
      </p>
    </section>
  );
}

function Board() {
  const store = useStore();
  useSeededPanes(store, PANES);
  return (
    <div className="ap-row">
      <AcceptZone zoneId={STRICT} label="Strict" note="no acceptPolicy" />
      <AcceptZone
        zoneId={LENIENT}
        label="Lenient"
        note="acceptPolicy takes up to 3 items"
        acceptPolicy={acceptUpToThree}
      />
      <AcceptZone
        zoneId={REFUSING}
        label="Refusing"
        note="acceptPolicy: () => false"
        acceptPolicy={refuseEverything}
      />
    </div>
  );
}

export const WideningTheCap: Story = () => {
  const store = useMemo(() => new Store(), []);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <Board />
          <div className="ap-prose">
            <p>
              All three zones are <code>strip</code> with <code>maxItems: 2</code>. Strict is full,
              so the strategy refuses a third pane: drag one in and the frame says Refuses and the
              release does nothing. Lenient holds one pane and has room — drag a pane in and the
              frame says Accepts, the drop lands, and both panes resize to share the zone.
            </p>
            <p>
              Refusing holds one pane, so the strategy has room for a second and would take it. Its{' '}
              <code>acceptPolicy</code> returns <code>false</code> regardless. An override narrows
              as well as widens, which is what makes it an override rather than a cap.
            </p>
            <p>
              Lenient now holds two panes. Bring in a third (the second arrival). Its{' '}
              <code>acceptPolicy</code> accepts three items. A fourth drop goes back to the
              strategy, which refuses it.
            </p>
            <p>
              The drop position sets the new <code>childOrder</code>. <code>strip</code> shares the
              zone between the first two panes and withholds the third. Drop near the top to place
              the incoming pane and withhold an existing one. The banner previews which pane would
              be withheld, then shows the result after release.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const SOURCE = asNodeId('zone-source');
const KINDS = asNodeId('zone-kinds');
const CAPPED = asNodeId('zone-capped');
const CLOSED = asNodeId('zone-closed');

const RULE_PANES: Seed[] = [
  [asNodeId('source-1'), SOURCE, 'Alpha'],
  [asNodeId('source-2'), SOURCE, 'Palette (tool)', 'tool'],
  [asNodeId('kinds-1'), KINDS, 'Charlie'],
  [asNodeId('capped-1'), CAPPED, 'Delta'],
  [asNodeId('capped-2'), CAPPED, 'Echo'],
  [asNodeId('closed-1'), CLOSED, 'Foxtrot'],
];

const OPEN = { axis: 'y', gap: 8, padding: 8, fill: true };
const KINDS_CONFIG = { ...OPEN, accepts: { kinds: ['panel'] } };
const CAPPED_CONFIG = { ...OPEN, accepts: { max: 2 } };
const CLOSED_CONFIG = { ...OPEN, accepts: false };

function RuleBoard() {
  const store = useStore();
  useSeededPanes(store, RULE_PANES);
  return (
    <div className="ap-row">
      <AcceptZone zoneId={SOURCE} label="Source" note="no rule" config={OPEN} />
      <AcceptZone
        zoneId={KINDS}
        label="Panels only"
        note="accepts: { kinds: ['panel'] }"
        config={KINDS_CONFIG}
      />
      <AcceptZone
        zoneId={CAPPED}
        label="Two at most"
        note="accepts: { max: 2 }"
        config={CAPPED_CONFIG}
      />
      <AcceptZone zoneId={CLOSED} label="Closed" note="accepts: false" config={CLOSED_CONFIG} />
    </div>
  );
}

export const RulesInConfig: Story = () => {
  const store = useMemo(() => new Store(), []);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <RuleBoard />
          <div className="ap-prose">
            <p>
              The same refusals as a callback, stated as data in each zone&apos;s{' '}
              <code>config.accepts</code>. None of these strips has a <code>maxItems</code>, so the
              strategy would take every drop here.
            </p>
            <p>
              Panels only accepts Alpha but refuses Palette: its <code>kind</code> is{' '}
              <code>tool</code>, not <code>panel</code>. Two at most is full, so a drop from outside
              is refused, but dragging Delta below Echo still reorders it — a reorder adds no child.
              Closed refuses everything, its own pane included.
            </p>
            <p>
              <code>lock.accept</code> is checked first and <code>acceptPolicy</code> after, so a
              callback can refuse more than the rule does but never less.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
