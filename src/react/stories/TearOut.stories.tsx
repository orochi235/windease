export default { title: 'Tear out' };

import type { Story } from '@ladle/react';
import {
  type KeyboardEvent,
  type RefCallback,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  asNodeId,
  createNode,
  type DropIntent,
  dockNode,
  floatingStrategy,
  floatNode,
  type Node,
  type NodeId,
  type Size,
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
  StrategyRegistryProvider,
  useChildren,
  useDragHandle,
  useLayoutContext,
  useStack,
  useStore,
} from '../index.js';
import { boxesIn, openSpotFor } from './tear-spot.js';
import '../styles.css';
import './tear-out.css';

const FLOATING = floatingStrategy(stripStrategy);
const STRATEGIES = {
  'floating-strip': FLOATING as never,
  stack: stackStrategy as never,
};

const STUDIO = asNodeId('studio');
const CANVAS = asNodeId('canvas');
const PANELS = asNodeId('panels');
const HEADER = 30;
const VIEWPORT = { w: 900, h: 480 };

const TABS = [
  { id: 'layers', title: 'Layers' },
  { id: 'channels', title: 'Channels' },
  { id: 'paths', title: 'Paths' },
];

type TearSizeMode = 'body' | 'fixed';
type MoveFocus = RefObject<{ id: NodeId; target: 'tab' | 'dock' } | undefined>;
const FIXED_TEAR_SIZE = { w: 240, h: 200 };

function makeStore(size: TearSizeMode): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: STUDIO,
      kind: 'zone',
      container: {
        strategyId: 'floating-strip',
        // Takes only tabs torn out of the stack: a floating panel dropped on
        // the canvas is not a move.
        config: { inner: { axis: 'x', fill: true }, handleSize: 24, accepts: 'tear' },
      },
    }),
  );
  s.registerNode(
    createNode({ id: CANVAS, kind: 'canvas', parentId: STUDIO, meta: { title: 'Canvas' } }),
  );
  s.showNode(CANVAS);
  s.registerNode(
    createNode({
      id: PANELS,
      kind: 'tabs',
      parentId: STUDIO,
      placement: { size: { w: 280 } },
      container: {
        strategyId: 'stack',
        config: {
          headerSize: HEADER,
          tear: 'float',
          show: 'dropped',
          fallback: 'next',
          ...(size === 'fixed' ? { tearSize: FIXED_TEAR_SIZE } : {}),
        },
      },
    }),
  );
  s.showNode(PANELS);
  for (const tab of TABS) {
    const id = asNodeId(tab.id);
    s.registerNode(
      createNode({ id, kind: 'tab', focus: true, parentId: PANELS, meta: { title: tab.title } }),
    );
    s.showNode(id);
  }
  return s;
}

const isFloating = (node: Node | undefined) => node?.membership?.placement.floating === true;
const isRtl = (el: HTMLElement) =>
  el.ownerDocument.defaultView?.getComputedStyle(el).direction === 'rtl';
const titleOf = (node: Node) => String(node.meta?.title ?? node.id);

function Tab({
  id,
  tabId,
  panelId,
  title,
  active,
  focusable,
  onPick,
  tabRef,
}: {
  id: NodeId;
  tabId: string;
  panelId: string;
  title: string;
  active: boolean;
  focusable: boolean;
  onPick: () => void;
  tabRef: RefCallback<HTMLButtonElement>;
}) {
  const { ref: gripRef, ...drag } = useDragHandle(id);
  const bindTab = useCallback<RefCallback<HTMLButtonElement>>(
    (element) => {
      const unbindTab = tabRef(element);
      const unbindGrip = gripRef?.(element);
      if (!element) return;
      return () => {
        unbindGrip?.();
        if (typeof unbindTab === 'function') unbindTab();
        else tabRef(null);
      };
    },
    [tabRef, gripRef],
  );
  return (
    <button
      type="button"
      ref={bindTab}
      role="tab"
      id={tabId}
      aria-controls={panelId}
      className="to-tab"
      data-tab={id}
      data-testid={`tab-${id}`}
      aria-selected={active}
      tabIndex={focusable ? 0 : -1}
      aria-keyshortcuts="Shift+Enter"
      onClick={onPick}
      {...drag}
    >
      {title}
    </button>
  );
}

/** The stack's chrome: a tab strip over the body, which the stack's own `headerSize` leaves room for. */
function PanelStack({ node, moveFocus }: { node: Node; moveFocus: MoveFocus }) {
  const stackId = useId();
  const tabChrome: ChromeMap = useMemo(
    () => ({
      tab: ({ node: tab }) => (
        <div
          className="to-page"
          data-testid={`page-${tab.id}`}
          id={`${stackId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${stackId}-${tab.id}`}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: A text-only tab panel is the next keyboard stop.
          tabIndex={0}
        >
          {titleOf(tab)}
        </div>
      ),
    }),
    [stackId],
  );
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [stripHost, setStripHost] = useState<HTMLDivElement | null>(null);

  // Only the active tab has a body to measure, so drop between the tab labels instead.
  const dropIntent = useCallback(({ point, sourceId }: DropIntentContext): DropIntent => {
    const strip = stripRef.current;
    if (!strip) return { kind: 'insert', index: 0 };
    const rtl = isRtl(strip);
    const labels = [...strip.querySelectorAll<HTMLElement>('[data-tab]')];
    const others = labels.filter((el) => el.dataset.tab !== sourceId);
    const index = others.filter((el) => {
      const r = el.getBoundingClientRect();
      const midpoint = r.left + r.width / 2;
      return rtl ? midpoint > point.x : midpoint < point.x;
    }).length;
    return { kind: 'insert', index };
  }, []);
  return (
    <div className="to-stack" data-testid="stack">
      <div ref={setStripHost} />
      <Container
        parentId={node.id}
        chrome={tabChrome}
        dropIntent={dropIntent}
        settleMs={0}
        overlay={
          stripHost &&
          createPortal(
            <PanelStackTabs
              id={node.id}
              stackId={stackId}
              stripRef={stripRef}
              moveFocus={moveFocus}
            />,
            stripHost,
          )
        }
      />
    </div>
  );
}

function PanelStackTabs({
  id,
  stackId,
  stripRef,
  moveFocus,
}: {
  id: NodeId;
  stackId: string;
  stripRef: RefObject<HTMLDivElement | null>;
  moveFocus: MoveFocus;
}) {
  const store = useStore();
  const { viewport } = useLayoutContext();
  const { tabs, activeId, activate } = useStack(id);
  const focusableId = activeId ?? tabs[0]?.id;
  const lostFocusedTab = useRef<string>(undefined);
  const tabRef = useCallback<RefCallback<HTMLButtonElement>>((element) => {
    if (!element) return;
    return () => {
      if (element.ownerDocument.activeElement === element) {
        lostFocusedTab.current = element.dataset.tab;
      }
    };
  }, []);
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const requested = moveFocus.current;
    if (requested?.target === 'tab') {
      const tab = strip.querySelector<HTMLButtonElement>(
        `[data-tab="${CSS.escape(requested.id)}"]`,
      );
      if (tab) {
        moveFocus.current = undefined;
        tab.focus({ preventScroll: true });
      }
    }
    const lost = lostFocusedTab.current;
    if (!lost) return;
    lostFocusedTab.current = undefined;
    if (requested?.target === 'dock') return;
    const doc = strip.ownerDocument;
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    const tab = strip.querySelector<HTMLButtonElement>('[tabindex="0"]');
    if (tab) tab.focus({ preventScroll: true });
    // The stack is empty. The torn tab's palette mounts after it and takes the focus.
    else moveFocus.current = { id: asNodeId(lost), target: 'dock' };
  });

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const source = (event.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    const at = tabs.findIndex((tab) => tab.id === source?.dataset.tab);
    const current = tabs[at];
    if (!current || !source) return;
    if (event.shiftKey && event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat) return;
      const config = store.truth.getNode(id)?.container?.config as { tearSize?: Size } | undefined;
      const size =
        config?.tearSize ?? (viewport ? { w: viewport.w, h: viewport.h - HEADER } : undefined);
      const studio = event.currentTarget.closest<HTMLElement>(`[data-node-container="${STUDIO}"]`);
      if (!size || !studio) return;
      const tabsRemain = tabs.length > 1;
      const box = openSpotFor(
        size,
        VIEWPORT,
        {
          avoid: boxesIn(studio, tabsRemain ? '.to-palette, .to-stack' : '.to-palette'),
          controls: boxesIn(studio, tabsRemain ? '.to-dock, .to-tabs' : '.to-dock'),
        },
        { w: source.offsetWidth + 52, h: 51 },
      );
      if (!box) return;
      moveFocus.current = { id: current.id, target: 'dock' };
      floatNode(store, FLOATING as never, current.id, STUDIO, {
        at: { x: box.x, y: box.y },
        container: VIEWPORT,
        size: { w: box.w, h: box.h },
      });
      return;
    }
    if (event.shiftKey) return;
    const forward = isRtl(event.currentTarget) ? 'ArrowLeft' : 'ArrowRight';
    let index: number;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        index = (at + (event.key === forward ? 1 : tabs.length - 1)) % tabs.length;
        break;
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = tabs.length - 1;
        break;
      default:
        return;
    }
    const next = tabs[index];
    if (!next) return;
    event.preventDefault();
    activate(next.id);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-tab]')[index]?.focus();
  };

  return (
    <>
      <div
        className="to-tabs"
        role="tablist"
        aria-label="Studio panels"
        ref={stripRef}
        onKeyDown={onTabKeyDown}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.id}
            id={tab.id}
            tabId={`${stackId}-${tab.id}`}
            panelId={`${stackId}-panel-${tab.id}`}
            title={tab.title}
            active={tab.id === activeId}
            focusable={tab.id === focusableId}
            onPick={() => activate(tab.id)}
            tabRef={tabRef}
          />
        ))}
      </div>
      {tabs.map((tab) =>
        tab.id === activeId ? null : (
          <div
            key={tab.id}
            id={`${stackId}-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`${stackId}-${tab.id}`}
            hidden
          />
        ),
      )}
    </>
  );
}

/** A torn-out tab: the top band moves it, the chip under it docks it back. */
function Palette({ node, moveFocus }: { node: Node; moveFocus: MoveFocus }) {
  const store = useStore();
  const dock = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (moveFocus.current?.target !== 'dock' || moveFocus.current.id !== node.id) return;
    moveFocus.current = undefined;
    dock.current?.focus({ preventScroll: true });
  }, [moveFocus, node.id]);
  return (
    <div className="to-palette" data-testid={`palette-${node.id}`}>
      <div className="to-palette__bar" />
      <div className="to-palette__tabs">
        <DragHandle nodeId={node.id} className="to-tab to-tab--chip">
          <span data-testid={`chip-${node.id}`}>{titleOf(node)}</span>
        </DragHandle>
        <button
          ref={dock}
          type="button"
          className="to-dock"
          aria-label={`Dock ${titleOf(node)}`}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.repeat) event.preventDefault();
          }}
          onClick={() => {
            moveFocus.current = { id: node.id, target: 'tab' };
            dockNode(store, node.id, PANELS, { from: FLOATING as never });
          }}
        >
          Dock
        </button>
      </div>
      <div className="to-palette__body">Drag the tab back into the stack or choose Dock.</div>
    </div>
  );
}

function Readout() {
  const floating = useChildren(STUDIO)
    .filter(isFloating)
    .map((c) => c.id);
  const docked = useChildren(PANELS).map((c) => c.id);
  return (
    <dl className="to-readout">
      <dt>Floating</dt>
      <dd data-testid="to-floating">{floating.join(' ')}</dd>
      <dt>Docked</dt>
      <dd data-testid="to-docked">{docked.join(' ')}</dd>
    </dl>
  );
}

/**
 * A panel stack docked beside a canvas, as in Photoshop. The stack says `tear: 'float'`, so
 * dragging a tab out onto the canvas floats it there, and dragging it back docks it. The
 * keyboard shortcuts use the same public float and dock operations.
 */
export const TearOut: Story<{ size: TearSizeMode }> = ({ size }) => {
  const moveFocus = useRef<MoveFocus['current']>(undefined);
  const [store] = useState(() => makeStore(size));
  useEffect(() => {
    store.updateContainerConfig(PANELS, {
      tearSize: size === 'fixed' ? FIXED_TEAR_SIZE : undefined,
    });
  }, [store, size]);

  const chrome: ChromeMap = useMemo(() => {
    const map: ChromeMap = {
      canvas: ({ node }) => (
        <div className="to-canvas" data-testid="canvas">
          {titleOf(node)}
        </div>
      ),
      tabs: ({ node }) => <PanelStack node={node} moveFocus={moveFocus} />,
      tab: ({ node }) => <Palette node={node} moveFocus={moveFocus} />,
    };
    return map;
  }, []);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="to-frame">
            <Container
              parentId={STUDIO}
              chrome={chrome}
              viewport={VIEWPORT}
              fit="width"
              affordances={true}
              settleMs={0}
              className="windease-zone to-studio"
            />
          </div>
          <Readout />
          <div className="to-prose">
            <p>
              Drag a tab out of the stack onto the canvas. It floats near the drop point, clamped to
              fit in the studio,{' '}
              {size === 'body'
                ? 'at the size of the tab body'
                : 'at the stack’s configured tearSize of 240×200'}
              . Move it by its top band or drag its tab chip back onto the stack to dock it. With a
              tab focused, press <kbd>Shift</kbd>+<kbd>Enter</kbd> to float it. The keyboard
              shortcut can open a smaller palette to keep existing Dock buttons reachable. Choose
              Dock to return it to the stack.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
TearOut.args = { size: 'body' };
TearOut.argTypes = {
  size: { options: ['body', 'fixed'], control: { type: 'radio' } },
};
