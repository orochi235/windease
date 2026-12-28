export default { title: 'Tab stack' };

import type { Story } from '@ladle/react';
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  accessibleName,
  asNodeId,
  createNode,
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
  Provider,
  type StackTab,
  StrategyRegistryProvider,
  useChildren,
  useNode,
  useStack,
  useStore,
} from '../index.js';
import { useLayoutContext } from '../LayoutContext.js';
import '../styles.css';
import { rectVars } from './rect-vars.js';
import { moveTab } from './tab-keys.js';
import './tab-stack.css';

const STRATEGIES = { stack: stackStrategy as never, strip: stripStrategy as never };

const ROOT = asNodeId('workbench');
const HEADER = 28;
const VIEWPORT = { w: 660, h: 260 };
const STACK_CONFIG = { headerSize: HEADER };

const PANES = [
  { id: 'editor', title: 'Editor' },
  { id: 'preview', title: 'Preview' },
  { id: 'console', title: 'Console' },
];

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: ROOT,
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: 8, padding: 8, fill: true },
      },
    }),
  );
  for (const pane of PANES) {
    const id = asNodeId(pane.id);
    s.registerNode(
      createNode({
        id,
        kind: 'panel',
        focus: true,
        parentId: ROOT,
        hints: { minSize: { w: 60, h: 0 } },
        meta: { title: pane.title },
      }),
    );
    s.showNode(id);
  }
  return s;
}

/** Document ids. `prefix` is the example's own `useId`, since every example here reuses the pane ids. */
const tabDomId = (prefix: string, id: NodeId) => `${prefix}-tab-${id}`;
const panelDomId = (prefix: string, id: NodeId) => `${prefix}-panel-${id}`;

function panelAttrs(prefix: string, node: Node) {
  if (node.membership?.parentId === ROOT) return {};
  return {
    role: 'tabpanel',
    id: panelDomId(prefix, node.id),
    'aria-labelledby': tabDomId(prefix, node.id),
    tabIndex: 0,
  };
}

/** The tab panel holds the heading and grip too, since both change with the tab. */
function DragPane({ node, prefix, children }: { node: Node; prefix: string; children: string }) {
  return (
    <div className="ts-pane" {...panelAttrs(prefix, node)}>
      <DragHandle nodeId={node.id} className="ts-panel">
        <header className="ts-panel__title" data-testid={`pane-${node.id}`}>
          {String(node.meta?.title ?? node.id)}
        </header>
        <div className="ts-panel__body">{children}</div>
      </DragHandle>
    </div>
  );
}

/**
 * Selects on the press, as browser tabs do: Safari's press focuses a partly
 * scrolled-out tab, which scrolls it out from under the pointer before a click.
 */
const pressTab = (select: () => void) => ({
  onMouseDown: (event: MouseEvent) => {
    if (event.button === 0) select();
  },
  onClick: select,
});

/**
 * The tab strip is the consumer's to draw; `useStack` says what to draw. While
 * a drop preview shows a pane that has no tab yet, the strip pictures its tab
 * and leaves the real tabs as they were: `committedId` stays the selected one.
 */
function TabStrip({
  id,
  prefix,
  committedId,
  onShow,
}: {
  id: NodeId;
  prefix: string;
  committedId?: NodeId | undefined;
  /** Told which pane is on show, the one a drop preview shows included. */
  onShow?: (id: NodeId | undefined) => void;
}) {
  const { tabs, activeId, activate } = useStack(id);
  const layout = useLayoutContext();
  const store = useStore();
  const source = layout.previewSourceId;
  const incoming =
    source !== undefined &&
    layout.containerId === id &&
    layout.placements?.has(source) &&
    !tabs.some((tab) => tab.id === source)
      ? source
      : undefined;
  const selectedId = incoming === undefined ? activeId : committedId;
  const shownId = incoming ?? activeId;
  useLayoutEffect(() => onShow?.(shownId), [onShow, shownId]);
  return (
    <div
      className="ts-tabs"
      role="tablist"
      aria-label={id === DOCS ? 'Docs tabs' : 'Pane tabs'}
      onKeyDown={moveTab}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          data-tab={tab.id}
          data-testid={`tab-${tab.id}`}
          id={tabDomId(prefix, tab.id)}
          aria-controls={tab.id === shownId ? panelDomId(prefix, tab.id) : undefined}
          aria-selected={tab.id === selectedId}
          tabIndex={tab.id === selectedId ? 0 : -1}
          className="ts-tab"
          data-shown={tab.id === shownId || undefined}
          {...pressTab(() => activate(tab.id))}
        >
          {tab.title}
        </button>
      ))}
      {incoming !== undefined && (
        <span
          className="ts-tab ts-tab--incoming"
          data-testid="tab-incoming"
          data-shown
          aria-hidden="true"
        >
          {accessibleName(store.published, incoming)}
        </span>
      )}
    </div>
  );
}

function Readout() {
  const children = useChildren(ROOT);
  const describe = (n: Node): string =>
    n.container ? `[${n.container.childOrder.join(' ')}]` : String(n.id);
  return (
    <p className="ts-readout">
      Tree:{' '}
      <span className="ts-readout__value" data-testid="ts-readout">
        {children.map(describe).join(' ')}
      </span>
    </p>
  );
}

export const StackOnDrop: Story = () => {
  const store = useMemo(() => makeStore(), []);
  const prefix = useId();

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <DragPane node={node} prefix={prefix}>
          Drag me onto the middle of another pane.
        </DragPane>
      ),
      group: ({ node }) => (
        <div className="ts-stack" data-testid={`stack-${node.id}`}>
          <TabStrip id={node.id} prefix={prefix} />
          <Container parentId={node.id} chrome={chrome} />
        </div>
      ),
    }),
    [prefix],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider stackConfig={STACK_CONFIG}>
          <div className="ts-frame">
            <Container
              parentId={ROOT}
              chrome={chrome}
              viewport={VIEWPORT}
              stackOnDrop
              className="windease-zone ts-zone"
            />
          </div>
          <Readout />
          <div className="ts-prose">
            <p>
              Drag Editor by its header onto the <b>middle</b> of Console to make a tabbed stack. A
              drop near a pane's left or right <b>edge</b> inserts beside it.
            </p>
            <p>
              Click a tab to switch, or focus one and use <kbd>←</kbd> <kbd>→</kbd>. Drag the active
              pane by its header out of the stack and drop near Preview's right edge. The two-pane
              stack dissolves and the surviving pane returns to the row.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const DOCS = asNodeId('docs');

type Fallback = 'next' | 'prev' | 'first' | 'recent';

function makePolicyStore(fallback: Fallback): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: ROOT,
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', gap: 8, padding: 8, fill: true } },
    }),
  );
  s.registerNode(
    createNode({
      id: DOCS,
      kind: 'group',
      parentId: ROOT,
      container: {
        strategyId: 'stack',
        config: { ...STACK_CONFIG, fallback, activeId: 'license' },
      },
    }),
  );
  s.showNode(DOCS);
  for (const [id, title, parentId] of [
    ['readme', 'README', DOCS],
    ['license', 'LICENSE', DOCS],
    ['changelog', 'CHANGELOG', DOCS],
    ['notes', 'Notes', ROOT],
    ['todo', 'TODO', ROOT],
  ] as const) {
    s.registerNode(
      createNode({
        id: asNodeId(id),
        kind: 'panel',
        focus: true,
        parentId,
        hints: { minSize: { w: 60, h: 0 } },
        meta: { title },
      }),
    );
    s.showNode(asNodeId(id));
  }
  // After the initial tabs: set first, each registration would have taken the stack.
  s.updateContainerConfig(DOCS, { show: 'dropped' });
  return s;
}

function ActiveReadout({ id, shownId }: { id: NodeId; shownId: NodeId | undefined }) {
  const configured = (useNode(id)?.container?.config as { activeId?: string } | undefined)
    ?.activeId;
  return (
    <p className="ts-readout">
      Showing:{' '}
      <span className="ts-readout__value" data-testid="ts-active">
        {shownId ?? 'none'}
      </span>{' '}
      · config activeId:{' '}
      <span className="ts-readout__value" data-testid="ts-configured">
        {configured ?? 'unset'}
      </span>
    </p>
  );
}

/** Reads the committed tab out here, where the drop preview in the body's layout is not in scope. */
function PreviewedStack({
  id,
  prefix,
  chrome,
  onShow,
}: {
  id: NodeId;
  prefix: string;
  chrome: ChromeMap;
  onShow: (id: NodeId | undefined) => void;
}) {
  const { activeId } = useStack(id);
  return (
    <div className="ts-stack" data-testid={`stack-${id}`}>
      <Container
        parentId={id}
        chrome={chrome}
        overlay={<TabStrip id={id} prefix={prefix} committedId={activeId} onShow={onShow} />}
      />
    </div>
  );
}

/** Acts on the stack's active tab, the way a tab's own close button would. */
function ActiveActions({ id }: { id: NodeId }) {
  const store = useStore();
  const { tabs, activeId } = useStack(id);
  const actions = useRef<HTMLParagraphElement>(null);
  const apply = (button: HTMLButtonElement, close: boolean) => {
    if (!activeId) return;
    if (tabs.length === 1 && button.ownerDocument.activeElement === button)
      actions.current?.focus();
    if (close) store.unregisterNode(activeId);
    else store.hideNode(activeId);
  };
  return (
    <p className="ts-actions" ref={actions} tabIndex={-1}>
      {activeId ? (
        <>
          <button
            type="button"
            data-testid="close-active"
            onClick={(event) => apply(event.currentTarget, true)}
          >
            Close {activeId}
          </button>
          <button
            type="button"
            data-testid="hide-active"
            onClick={(event) => apply(event.currentTarget, false)}
          >
            Hide {activeId}
          </button>
        </>
      ) : (
        'No visible tabs'
      )}
    </p>
  );
}

/**
 * A stack whose behavior is config: `show: 'dropped'` shows a pane dropped into it, and
 * `fallback` picks the tab that shows when the active one closes. No host listener does either.
 */
export const ShowAndFallback: Story<{ fallback: Fallback }> = ({ fallback }) => {
  const [store] = useState(() => makePolicyStore(fallback));
  const prefix = useId();
  useLayoutEffect(() => store.updateContainerConfig(DOCS, { fallback }), [store, fallback]);
  const [shownId, setShownId] = useState<NodeId | undefined>();

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <DragPane node={node} prefix={prefix}>
          Drag me into the tabbed stack.
        </DragPane>
      ),
      group: ({ node }) => (
        <PreviewedStack id={node.id} prefix={prefix} chrome={chrome} onShow={setShownId} />
      ),
    }),
    [prefix],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="ts-frame">
            <Container
              parentId={ROOT}
              chrome={chrome}
              viewport={VIEWPORT}
              className="windease-zone ts-zone"
            />
          </div>
          <ActiveReadout id={DOCS} shownId={shownId} />
          <ActiveActions id={DOCS} />
          <div className="ts-prose">
            <p>
              The stack's config says <code>show: 'dropped'</code>: drag Notes or TODO by its header
              into the stack and it becomes the tab you are looking at.
            </p>
            <p>
              It also says <code>fallback: '{fallback}'</code>: close or hide the active tab and the
              stack shows{' '}
              {fallback === 'first'
                ? 'its first tab'
                : fallback === 'recent'
                  ? 'the tab you were on before it: click through a few tabs first'
                  : `the tab ${fallback === 'next' ? 'after' : 'before'} it, or the one on the other side at an end`}
              .
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
ShowAndFallback.args = { fallback: 'next' };
ShowAndFallback.argTypes = {
  fallback: { options: ['next', 'prev', 'first', 'recent'], control: { type: 'radio' } },
};

const SIDED = asNodeId('sided');
const TAB_SIZE = 24;
const PANEL_MIN_HEIGHT = 72;
const PANEL_MIN_WIDTH = 120;
const SIDED_PADDING = 8;
const SIDE_BAND = 110;

type Tabs = 'strip' | 'stacked';
type Side = 'top' | 'bottom' | 'left' | 'right';

function bandConfig(tabs: Tabs, side: Side) {
  return {
    tabs,
    side,
    headerSize: side === 'left' || side === 'right' ? SIDE_BAND : HEADER,
    tabSize: TAB_SIZE,
  };
}

function makeSidedStore(tabs: Tabs, side: Side): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: ROOT,
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', padding: SIDED_PADDING, fill: true } },
    }),
  );
  s.registerNode(
    createNode({
      id: SIDED,
      kind: 'sided',
      parentId: ROOT,
      container: {
        strategyId: 'stack',
        config: bandConfig(tabs, side),
      },
    }),
  );
  s.showNode(SIDED);
  for (const pane of PANES) {
    s.registerNode(
      createNode({
        id: asNodeId(pane.id),
        kind: 'panel',
        focus: true,
        parentId: SIDED,
        meta: { title: pane.title },
      }),
    );
    s.showNode(asNodeId(pane.id));
  }
  return s;
}

/**
 * Draws the tabs into the band the strategy reserved. Rendered from the stack's
 * `overlay`, so `useStack` reads the band from that layout; the tabs
 * themselves are this story's.
 */
function BandTabs({ id, prefix }: { id: NodeId; prefix: string }) {
  const { tabs, activeId, activate, band } = useStack(id);
  const config = useNode(id)?.container?.config as { side?: Side } | undefined;
  if (!band) return null;
  const stacked = tabs.some((t) => t.bar);
  const sideEdge = config?.side === 'left' || config?.side === 'right';
  const vertical = stacked !== sideEdge;
  const keyboard = {
    'aria-label': 'Stack panes',
    'aria-orientation': vertical ? ('vertical' as const) : ('horizontal' as const),
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => moveTab(e, vertical),
  };
  const button = (tab: StackTab, style?: CSSProperties) => (
    <button
      key={tab.id}
      type="button"
      role="tab"
      data-testid={`tab-${tab.id}`}
      id={tabDomId(prefix, tab.id)}
      aria-controls={tab.id === activeId ? panelDomId(prefix, tab.id) : undefined}
      aria-selected={tab.id === activeId}
      tabIndex={tab.id === activeId ? 0 : -1}
      className={stacked ? 'ts-tab ts-bar' : 'ts-tab'}
      data-shown={tab.id === activeId || undefined}
      data-sideways={stacked && sideEdge ? true : undefined}
      style={style}
      {...pressTab(() => activate(tab.id))}
    >
      {tab.title}
    </button>
  );
  if (stacked) {
    return (
      <div role="tablist" data-testid="ts-band" {...keyboard}>
        {tabs.map((tab) => tab.bar && button(tab, rectVars(tab.bar)))}
      </div>
    );
  }
  return (
    <div
      role="tablist"
      data-testid="ts-band"
      className="ts-band"
      data-vertical={sideEdge || undefined}
      style={rectVars(band)}
      {...keyboard}
    >
      {tabs.map((tab) => button(tab))}
    </div>
  );
}

/**
 * The stack reserves its tab band on any edge, as one strip of tabs or as
 * i3's stacked title bars, one per child. The tabs are drawn where the
 * strategy's channels say the band is.
 */
export const TabsAndSide: Story<{ tabs: Tabs; side: Side }> = ({ tabs, side }) => {
  const [store] = useState(() => makeSidedStore(tabs, side));
  const prefix = useId();
  useLayoutEffect(
    () => store.updateContainerConfig(SIDED, bandConfig(tabs, side)),
    [store, tabs, side],
  );
  const added = useRef(0);
  const count = () => store.getNode(SIDED)?.container?.childOrder.length ?? 0;
  const paneCount = useSyncExternalStore((notify) => store.subscribe(notify), count, count);
  const extent = side === 'left' || side === 'right' ? 'w' : 'h';
  const panelMin = extent === 'w' ? PANEL_MIN_WIDTH : PANEL_MIN_HEIGHT;
  const stackedExtent = (panes: number) => panes * TAB_SIZE + panelMin + 2 * SIDED_PADDING;
  const full = tabs === 'stacked' && stackedExtent(paneCount + 1) > VIEWPORT[extent];
  // Another style or edge may have let in more panes than this band has room to stack.
  const viewport =
    tabs === 'stacked'
      ? { ...VIEWPORT, [extent]: Math.max(VIEWPORT[extent], stackedExtent(paneCount)) }
      : VIEWPORT;
  const addPane = () => {
    if (full) return;
    added.current += 1;
    const id = asNodeId(`extra-${added.current}`);
    store.registerNode(
      createNode({
        id,
        kind: 'panel',
        focus: true,
        parentId: SIDED,
        meta: { title: `Extra ${added.current}` },
      }),
    );
    store.showNode(id);
  };

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <div className="ts-panel" data-testid={`body-${node.id}`} {...panelAttrs(prefix, node)}>
          <header className="ts-panel__title">{String(node.meta?.title ?? node.id)}</header>
          <div className="ts-panel__body">The body sits beside the band, on whichever edge.</div>
        </div>
      ),
      sided: ({ node }) => (
        <div className="ts-stack" data-testid={`stack-${node.id}`}>
          <Container
            parentId={node.id}
            chrome={chrome}
            overlay={<BandTabs id={node.id} prefix={prefix} />}
          />
        </div>
      ),
    }),
    [prefix],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="ts-frame">
          <Container
            parentId={ROOT}
            chrome={chrome}
            viewport={viewport}
            className="windease-zone ts-zone"
          />
        </div>
        <p className="ts-actions">
          <button type="button" data-testid="add-pane" onClick={addPane} aria-disabled={full}>
            Add a pane
          </button>
        </p>
        <div className="ts-prose">
          <p>
            <code>tabs: '{tabs}'</code>, <code>side: '{side}'</code>.{' '}
            {tabs === 'stacked'
              ? `Each child has its own ${TAB_SIZE}px title bar, so the band grows with every pane you add.`
              : 'One band of tabs, headerSize thick.'}{' '}
            Click a tab to show its pane.
          </p>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
TabsAndSide.args = { tabs: 'stacked', side: 'top' };
TabsAndSide.argTypes = {
  tabs: { options: ['strip', 'stacked'], control: { type: 'radio' } },
  side: { options: ['top', 'bottom', 'left', 'right'], control: { type: 'radio' } },
};
