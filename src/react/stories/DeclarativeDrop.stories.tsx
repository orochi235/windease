export default { title: 'Declarative' };

import type { Story } from '@ladle/react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  asNodeId,
  createNode,
  elementScale,
  type DropIntent as Intent,
  type Node,
  type NodeId,
  Store,
  stackStrategy,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  type DropIntentContext,
  Provider,
  preserveStoreOrder,
  StrategyRegistryProvider,
  useStack,
  useStore,
  Zone,
} from '../index.js';
import '../styles.css';
import './declarative-drop.css';

const STRATEGIES = { stack: stackStrategy as never, strip: stripStrategy as never };

const ROOT = asNodeId('shelf');
const VIEWPORT = { w: 660, h: 300 };
const SPLIT_CONFIG = { gap: 6 };
const STACK_CONFIG = { headerSize: 26 };

interface Pane {
  id: NodeId;
  title: string;
  /** Explicit width, so `CustomDropIntent` has a pane of each size. */
  width?: number;
}

const PANES: Pane[] = [
  { id: asNodeId('alpha'), title: 'Alpha' },
  { id: asNodeId('bravo'), title: 'Bravo' },
  { id: asNodeId('charlie'), title: 'Charlie' },
];

const NARROW_PANES: Pane[] = [
  { id: asNodeId('alpha'), title: 'Alpha' },
  { id: asNodeId('bravo'), title: 'Bravo (wide)' },
  { id: asNodeId('charlie'), title: 'Sliver', width: 90 },
];

/** Stacking buries a pane behind a tab strip, which a 90px sliver has no room
 *  to show. Everything else is the shipped hit-test — a custom resolver is
 *  usually one call plus a rule, not a reimplementation. */
const MIN_STACK_W = 160;

function PaneBody({ id, title }: { id: NodeId; title: string }) {
  return (
    <div className="dd-pane">
      <DragHandle nodeId={id}>
        <header className="dd-pane__title" data-testid={`grip-${id}`}>
          {title}
        </header>
      </DragHandle>
      <div className="dd-pane__body">Drop me on a seam, an edge, or a middle.</div>
    </div>
  );
}

/** The tab strip a stack needs, or its children are unreachable. */
function Tabs({ id, children }: { id: NodeId; children: ReactNode }) {
  const { tabs, activeId, activate } = useStack(id);
  const panelId = useId();
  const tabId = (tab: NodeId) => `${panelId}-tab-${tab}`;
  return (
    <>
      <div
        className="dd-tabs"
        role="tablist"
        aria-label={`Stacked panes: ${tabs.map((tab) => tab.title).join(', ')}`}
        onKeyDown={(event) => {
          if (tabs.length === 0) return;
          const selected = tabs.findIndex((tab) => tab.id === activeId);
          const last = tabs.length - 1;
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? last
                : event.key === 'ArrowRight'
                  ? (selected + 1) % tabs.length
                  : event.key === 'ArrowLeft'
                    ? (Math.max(0, selected) + last) % tabs.length
                    : undefined;
          if (next === undefined) return;
          const tab = tabs[next];
          if (!tab) return;
          event.preventDefault();
          activate(tab.id);
          event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
        }}
      >
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            role="tab"
            id={tabId(t.id)}
            aria-controls={panelId}
            className="dd-tab"
            aria-selected={t.id === activeId}
            tabIndex={t.id === activeId ? 0 : -1}
            data-testid={`tab-${t.id}`}
            title={t.title}
            onClick={() => activate(t.id)}
          >
            {t.title}
          </button>
        ))}
      </div>
      <div
        className="dd-nested__panel"
        role="tabpanel"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: The panel content has no keyboard stop of its own.
        tabIndex={0}
        id={panelId}
        aria-labelledby={activeId === undefined ? undefined : tabId(activeId)}
      >
        {children}
      </div>
    </>
  );
}

/** Every container as `id:child,child`, so a spec can assert the nesting a
 *  drop produced without reaching into the store. */
function Readout() {
  const store = useStore();
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const snapshot = useCallback(() => {
    const walk = (id: NodeId): string[] => {
      const node = store.getNode(id);
      if (!node?.container) return [];
      const kids = node.container.childOrder;
      return [`${id}:${kids.join(',')}`, ...kids.flatMap(walk)];
    };
    return walk(ROOT).join(' ');
  }, [store]);
  const text = useSyncExternalStore(subscribe, snapshot, snapshot);
  return (
    <p className="dd-readout">
      Tree:{' '}
      <span className="dd-readout__value" data-testid="dd-readout">
        {text}
      </span>
    </p>
  );
}

const PREVIEW_MODES = ['layout', 'element', 'none'] as const;
type PreviewMode = (typeof PREVIEW_MODES)[number];

interface ShelfProps {
  panes?: Pane[];
  /** Replaces the built-in hit-test on the shelf and on every nested group. */
  intent?: (ctx: DropIntentContext) => Intent | undefined;
  /** What a prospective split draws, on the preset shelf and inside its groups. */
  preview?: PreviewMode;
}

function Shelf({ panes = PANES, intent, preview = 'layout' }: ShelfProps = {}) {
  const store = useStore();
  // The zone is JSX-owned; its panes are not. A drop that stacks or splits
  // re-parents a pane under a container the store made, and a preset can only
  // adopt a node it created itself — so the panes are the store's.
  useEffect(() => {
    if (!store.getNode(ROOT)) return;
    for (const pane of panes) {
      if (store.getNode(pane.id)) continue;
      store.registerNode(
        createNode({
          id: pane.id,
          kind: 'panel',
          focus: true,
          parentId: ROOT,
          hints: { minSize: { w: 40, h: 30 } },
          ...(pane.width ? { placement: { size: { w: pane.width } } } : {}),
          meta: { title: pane.title },
        }),
      );
      store.showNode(pane.id);
    }
  }, [store, panes]);

  const renderNested = useCallback(
    function renderNested(node: Node) {
      if (!node.container)
        return <PaneBody id={node.id} title={String(node.meta?.title ?? node.id)} />;
      const chrome: ChromeMap = {
        panel: ({ node }) => renderNested(node),
        group: ({ node }) => renderNested(node),
      };
      const contents = (
        <Container
          parentId={node.id}
          chrome={chrome}
          stackOnDrop
          splitOnDrop
          splitPreview={preview}
          affordances
          className="windease-zone dd-nested__zone"
          {...(intent ? { dropIntent: intent } : {})}
        />
      );
      return (
        <div className="dd-nested">
          {node.container.strategyId === 'stack' ? <Tabs id={node.id}>{contents}</Tabs> : contents}
        </div>
      );
    },
    [intent, preview],
  );

  return (
    <Zone
      id={ROOT}
      strategyId="strip"
      config={{ axis: 'x', gap: 6, padding: 6, fill: true }}
      viewport={VIEWPORT}
      className="windease-zone dd-zone"
      sort={preserveStoreOrder}
      acceptsDrops
      stackOnDrop
      splitOnDrop
      splitPreview={preview}
      affordances
      renderImperative={renderNested}
      {...(intent ? { dropIntent: intent } : {})}
    />
  );
}

export const DropIntent: Story = () => {
  const store = useMemo(() => new Store(), []);
  const [preview, setPreview] = useState<PreviewMode>('layout');
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider splitConfig={SPLIT_CONFIG} stackConfig={STACK_CONFIG}>
          <div className="dd-frame">
            <Shelf preview={preview} />
          </div>
          <fieldset className="dd-modes">
            <legend>splitPreview</legend>
            {PREVIEW_MODES.map((m) => (
              <label key={m} className="dd-modes__option">
                <input
                  type="radio"
                  name="splitPreview"
                  value={m}
                  checked={preview === m}
                  onChange={() => setPreview(m)}
                  data-testid={`mode-${m}`}
                />
                {m}
              </label>
            ))}
          </fieldset>
          <Readout />
          <div className="dd-prose">
            <p>
              A <code>&lt;Zone&gt;</code> displays the store's panes and nested groups through{' '}
              <code>renderImperative</code>. Drag a pane by its header. In the horizontal shelf,
              drop at a <b>left or right seam</b> to insert, at the <b>top or bottom edge</b> to
              split, or in the <b>middle</b> to stack the panes into tabs. Inside a vertical group,
              use the top or bottom seam to insert and the left or right edge to split.
            </p>
            <p>
              An insert preview opens a gap at the seam. The <code>splitPreview</code> setting
              controls split previews: <code>layout</code> shrinks the hovered pane to its future
              size and shades the incoming half, <code>element</code> shades without shrinking, and{' '}
              <code>none</code> hides the split preview.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/**
 * The same shelf with `dropIntent` replacing the hit-test: a stack is refused
 * onto anything under 160px wide and becomes an insert beside it instead. The
 * `Sliver` sits at 90px, so its middle behaves like its seam.
 */
export const CustomDropIntent: Story = () => {
  const store = useMemo(() => new Store(), []);
  const frame = useRef<HTMLDivElement>(null);
  const noStackOnSlivers = useCallback(({ rects, resolve }: DropIntentContext): Intent => {
    const intent = resolve({ stack: true, split: true });
    if (intent.kind === 'stack' && frame.current) {
      const onto = rects.find((rect) => rect.id === intent.ontoId);
      if (onto && onto.rect.w / Math.abs(elementScale(frame.current).x) < MIN_STACK_W)
        return resolve({ stack: false, split: false });
    }
    return intent;
  }, []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider splitConfig={SPLIT_CONFIG} stackConfig={STACK_CONFIG}>
          <div className="dd-frame" ref={frame}>
            <Shelf panes={NARROW_PANES} intent={noStackOnSlivers} />
          </div>
          <Readout />
          <div className="dd-prose">
            <p>
              Drop <b>Alpha</b> on the middle of <b>Bravo</b> and the two stack, as they would
              without the override. Drop it on the middle of the <b>Sliver</b> and it inserts beside
              it — the rule refuses a stack onto a pane too narrow to show a tab strip. The resolver
              uses the built-in <code>resolve</code> function twice, once with stacking on and once
              with it off.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
