export default { title: 'Exotic / Desktop' };

import type { Story } from '@ladle/react';
import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { asNodeId, type Node, type NodeId, type Store, type View } from '../../index.js';
import { OVERLAP_STRATEGIES, PRESETS } from '../../nuts/overlap-scenarios/index.js';
import { type Preset, presetToStore } from '../../nuts/preset.js';
import {
  type ChromeMap,
  Container,
  DragProvider,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
  useChildren,
  useDragHandle,
  useNode,
  useStack,
  useStore,
} from '../index.js';
import '../styles.css';
import './exotic-desktop.css';

import * as React from 'react';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';
import { TabMoveFocusScope, useMovedTabRef } from './tab-move-focus.js';
import { useRevealSelectedTab } from './tab-reveal.js';
import { tabListName, tabStopOf, usePanelTabIndex } from './tab-stops.js';

const placementOf = (node: Node | undefined) => node?.membership?.placement ?? {};
const parentOf = (store: Store, node: Node) =>
  node.membership ? store.getNode(node.membership.parentId) : undefined;
const titleOf = (node: Node) => String(node.meta?.title ?? node.id);

/** Whether the desktop draws `node` as an icon: a saved icon, or a window minimized into one. */
function isIcon(store: Store, node: Node): boolean {
  const placement = placementOf(node);
  if (node.kind === 'icon' || placement.icon === true) return true;
  const config = parentOf(store, node)?.container?.config as { minimize?: string } | undefined;
  return placement.minimized === true && config?.minimize === 'icon';
}

/** Draws a window's title bar and minimize glyph; dragging, raising and minimizing are the desktop's config. */
function DesktopWindow({ node }: { node: Node }) {
  const store = useStore();
  const config = parentOf(store, node)?.container?.config as { minimizable?: boolean } | undefined;
  if (isIcon(store, node)) {
    return <div className={withMetaClass('xd-icon xd-icon--window', node)}>{titleOf(node)}</div>;
  }
  return (
    <div className={withMetaClass('xd-window', node)}>
      <header
        className={`xd-window__bar${config?.minimizable ? ' xd-window__bar--controls' : ''}`}
        data-testid={`bar-${node.id}`}
      >
        <span className="xd-window__title">{titleOf(node)}</span>
      </header>
      <div className="xd-window__body">{String(node.id)}</div>
    </div>
  );
}

function Tab({
  id,
  parentId,
  title,
  active,
  tabStop,
  onPick,
  onNavigate,
  tearable,
}: {
  id: NodeId;
  parentId: NodeId;
  title: string;
  active: boolean;
  tabStop: boolean;
  onPick: () => void;
  onNavigate: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  tearable: boolean;
}) {
  const { ref: gripRef, ...drag } = useDragHandle(
    id,
    tearable ? undefined : { touchScroll: 'hold' },
  );
  const ref = useMovedTabRef(id, parentId, gripRef);
  return (
    <button
      type="button"
      role="tab"
      title={title}
      ref={ref}
      data-story-tab={id}
      className="xd-tab__label"
      data-testid={`tab-${id}`}
      id={`xd-tab-${id}`}
      aria-controls={active ? `xd-panel-${id}` : undefined}
      aria-selected={active}
      aria-keyshortcuts={tearable ? undefined : 'Delete'}
      tabIndex={tabStop ? 0 : -1}
      onClick={onPick}
      onKeyDown={onNavigate}
      style={tearable ? { touchAction: 'none' } : undefined}
      {...drag}
    >
      {title}
    </button>
  );
}

/** A stack's tabs. Dragging one out, or back in, is the stack's `tear` config. */
function TabStrip({ node }: { node: Node }) {
  const store = useStore();
  const stack = useStack(node.id);
  const { tabs, activeId, activate } = stack;
  const tabStop = tabStopOf(stack);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const focusAfterClose = useRef<{ id: NodeId; index: number; active: boolean } | null>(null);
  useRevealSelectedTab(stripRef, activeId, { tabBox: '.xd-tab' });
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const closed = focusAfterClose.current;
    if (!strip || !closed || tabs.some(({ id }) => id === closed.id)) return;
    focusAfterClose.current = null;
    const nextId = closed.active ? activeId : tabs[Math.min(closed.index, tabs.length - 1)]?.id;
    const next =
      nextId && strip.querySelector<HTMLButtonElement>(`[data-testid="tab-${CSS.escape(nextId)}"]`);
    (next || strip).focus({ preventScroll: true });
  }, [activeId, tabs]);
  const config = node.container?.config as { headerSize?: number; tear?: string } | undefined;
  const header = config?.headerSize ?? 0;
  const navigate = (id: NodeId, event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (key === 'Delete' && !config?.tear && id === activeId) {
      event.preventDefault();
      focusAfterClose.current = { id, index: 0, active: true };
      store.unregisterNode(id);
      return;
    }
    const n = tabs.length;
    const index = tabs.findIndex((tab) => tab.id === id);
    let nextIndex: number;
    if (key === 'ArrowLeft') nextIndex = (index + n - 1) % n;
    else if (key === 'ArrowRight') nextIndex = (index + 1) % n;
    else if (key === 'Home') nextIndex = 0;
    else if (key === 'End') nextIndex = n - 1;
    else return;
    const next = tabs[nextIndex];
    if (!next) return;
    event.preventDefault();
    activate(next.id);
    const strip = event.currentTarget.closest('[role="tablist"]');
    strip
      ?.querySelector<HTMLButtonElement>(`[data-testid="tab-${CSS.escape(next.id)}"]`)
      ?.focus({ preventScroll: true });
  };
  return (
    <div
      ref={stripRef}
      className={`xd-tabs ${header >= 30 ? 'xd-tabs--tall' : 'xd-tabs--short'}`}
      role="tablist"
      aria-label={tabListName(node.meta?.title, tabs)}
      tabIndex={tabs.length === 0 ? -1 : undefined}
    >
      {tabs.map((tab, index) => (
        <div key={tab.id} className="xd-tab" role="presentation">
          <Tab
            id={tab.id}
            parentId={node.id}
            title={tab.title}
            active={tab.id === activeId}
            tabStop={tab.id === tabStop}
            onPick={() => activate(tab.id)}
            onNavigate={(event) => navigate(tab.id, event)}
            tearable={Boolean(config?.tear)}
          />
          {config?.tear ? null : (
            <button
              type="button"
              className="xd-tab__action"
              tabIndex={-1}
              data-testid={`close-${tab.id}`}
              aria-label={`Close ${tab.title}`}
              onClick={(event) => {
                const button = event.currentTarget;
                focusAfterClose.current = button.parentElement?.contains(
                  button.ownerDocument.activeElement,
                )
                  ? { id: tab.id, index, active: tab.id === activeId }
                  : null;
                store.unregisterNode(tab.id);
              }}
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** A stack's frame. `children` puts the strip in its Container's overlay, where `useStack` reads
 *  the layout being drawn, drop preview included. */
function StackFrame({ node, children }: { node: Node; children: (strip: ReactNode) => ReactNode }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <div className={withMetaClass('xd-stack', node)} data-testid={`stack-${node.id}`}>
      <div ref={setHost} />
      {children(host ? createPortal(<TabStrip node={node} />, host) : null)}
    </div>
  );
}

function TabPage({ node }: { node: Node }) {
  const tabIndex = usePanelTabIndex(node.id);
  return (
    <div
      className={withMetaClass('xd-page', node)}
      data-testid={`page-${node.id}`}
      id={`xd-panel-${node.id}`}
      role="tabpanel"
      aria-labelledby={`xd-tab-${node.id}`}
      tabIndex={tabIndex}
    >
      {titleOf(node)}
    </div>
  );
}

/** A torn-out panel: the bar over it moves it, and its tab, the workspace's
 *  `reorder: 'handle'`, drags it back into a group. */
function FloatingTab({ node }: { node: Node }) {
  return (
    <div className={withMetaClass('xd-palette', node)} data-testid={`palette-${node.id}`}>
      <header className="xd-palette__bar" />
      <div className="xd-palette__tabs">
        <span className="xd-palette__tab" data-testid={`chip-${node.id}`} data-windease-handle>
          {titleOf(node)}
        </span>
      </div>
      <div className="xd-palette__body" />
    </div>
  );
}

const chrome: ChromeMap = {
  window: ({ node }) => <DesktopWindow node={node} />,
  icon: ({ node }) => (
    <div className={withMetaClass('xd-icon', node)} data-testid={`icon-${node.id}`}>
      {titleOf(node)}
    </div>
  ),
  palette: ({ node }) => (
    <div className={withMetaClass('xd-palette', node)}>
      <header className="xd-palette__bar">{titleOf(node)}</header>
      <div className="xd-palette__body">{String(node.id)}</div>
    </div>
  ),
  tab: ({ node }) =>
    placementOf(node).floating === true ? <FloatingTab node={node} /> : <TabPage node={node} />,
  tabs: ({ node }) => (
    <StackFrame node={node}>
      {(strip) => (
        <Container
          parentId={node.id}
          chrome={chrome}
          className="windease-zone"
          settleMs={0}
          overlay={strip}
        />
      )}
    </StackFrame>
  ),
  dock: ({ node }) => (
    <Container
      parentId={node.id}
      chrome={chrome}
      className={withMetaClass('windease-zone xd-dock', node)}
      settleMs={0}
    />
  ),
  canvas: ({ node }) => <div className={withMetaClass('xd-canvas', node)}>{titleOf(node)}</div>,
  'snap-zone': ({ node }) => (
    <div className={withMetaClass('xd-snap-zone', node)}>{titleOf(node)}</div>
  ),
};

interface DesktopFront {
  window: NodeId | null;
  palette: NodeId | null;
}

const EMPTY_FRONT: DesktopFront = { window: null, palette: null };

function Readout({
  rootId,
  front,
  stack,
}: {
  rootId: NodeId;
  front: DesktopFront;
  stack: boolean;
}) {
  const children = useChildren(rootId);
  const floating = children.filter((c) => placementOf(c).floating === true).map((c) => c.id);
  return (
    <dl className="xd-readout">
      <dt>{stack ? 'Active tab' : 'Top window'}</dt>
      <dd data-testid="xd-top">{front.window ?? ''}</dd>
      {front.palette ? (
        <>
          <dt>Always on top</dt>
          <dd data-testid="xd-top-layer">{front.palette}</dd>
        </>
      ) : null}
      <dt>Floating</dt>
      <dd data-testid="xd-floating">{floating.join(' ')}</dd>
    </dl>
  );
}

function ReportTopWindow({
  placements,
  floatingOnly,
  report,
}: {
  placements: OverlayContext['placements'];
  floatingOnly: boolean;
  report: (front: DesktopFront) => void;
}) {
  const store = useStore();
  let top: NodeId | null = null;
  let palette: NodeId | null = null;
  let depth = -Infinity;
  let paletteDepth = -Infinity;
  for (const [id, rect] of placements) {
    const node = store.getNode(id);
    if (node && isIcon(store, node)) continue;
    const placement = placementOf(node);
    if (floatingOnly && placement.floating !== true) continue;
    if (placement.layer === 'top') {
      if (rect.z > paletteDepth) {
        palette = id;
        paletteDepth = rect.z;
      }
    } else if (rect.z > depth) {
      top = id;
      depth = rect.z;
    }
  }
  React.useLayoutEffect(() => report({ window: top, palette }), [report, top, palette]);
  return null;
}

/** A stack at the root has no parent chrome to draw its tab strip, so draw it here. */
function RootFrame({
  rootId,
  children,
}: {
  rootId: NodeId;
  children: (strip: ReactNode) => ReactNode;
}) {
  const root = useNode(rootId);
  if (root?.container?.strategyId !== 'stack') return <>{children(null)}</>;
  return <StackFrame node={root}>{children}</StackFrame>;
}

function PresetView({ preset }: { preset: Preset }) {
  const store = useMemo(() => presetToStore(preset), [preset]);
  const [front, setFront] = React.useState<DesktopFront>(EMPTY_FRONT);
  const rootId = asNodeId(preset.mechanics.id);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const shadeFromTitle = (e: MouseEvent<HTMLDivElement>) => {
    if (preset.id !== 'macos9-windowshade' || !(e.target instanceof Element)) return;
    const grip = e.target.closest('[data-affordance-hit^="desktop:drag:"]');
    const raw = grip?.getAttribute('data-affordance-hit')?.slice('desktop:drag:'.length);
    if (!raw) return;
    const id = asNodeId(raw);
    const node = store.truth.getNode(id);
    if (node?.membership?.parentId !== rootId) return;
    store.patchPlacement(id, { minimized: placementOf(node).minimized !== true });
  };
  const overflow = preset.mechanics.config?.overflowMode ?? preset.mechanics.config?.overflow;
  const pans = overflow === 'scroll';
  const [scale, setScale] = useState(1);
  const view: View = useMemo(() => ({ x: 0, y: 0, scale }), [scale]);
  const pendingScroll = useRef<{ x: number; y: number; scale: number } | null>(null);
  const zoom = React.useCallback(
    (factor: number, point?: { x: number; y: number }) => {
      const frame = frameRef.current;
      if (!frame) return;
      const pending = pendingScroll.current;
      const current = pending?.scale ?? scale;
      const next = Math.min(2, Math.max(0.125, current * factor));
      if (next === current) return;
      const { x, y } = point ?? { x: frame.clientWidth / 2, y: frame.clientHeight / 2 };
      const ratio = next / current;
      pendingScroll.current = {
        scale: next,
        x: ((pending?.x ?? frame.scrollLeft) + x) * ratio - x,
        y: ((pending?.y ?? frame.scrollTop) + y) * ratio - y,
      };
      setScale(next);
    },
    [scale],
  );
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const scroll = pendingScroll.current;
    if (!frame || scroll?.scale !== scale) return;
    // The container applies the new scaled overflow origin in its layout effects.
    const frameId = requestAnimationFrame(() => {
      if (pendingScroll.current !== scroll) return;
      pendingScroll.current = null;
      frame.scrollLeft = scroll.x;
      frame.scrollTop = scroll.y;
    });
    return () => cancelAnimationFrame(frameId);
  }, [scale]);
  useEffect(() => {
    const frame = frameRef.current;
    if (!pans || !frame) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = frame.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.clientHeight : 1;
      zoom(Math.exp((-event.deltaY * unit) / 200), {
        x: event.clientX - rect.left - frame.clientLeft,
        y: event.clientY - rect.top - frame.clientTop,
      });
    };
    frame.addEventListener('wheel', wheel, { passive: false });
    return () => frame.removeEventListener('wheel', wheel);
  }, [pans, zoom]);
  // Scrollable canvases and root stacks keep their designed dimensions.
  const fit = pans || preset.mechanics.strategy === 'stack' ? undefined : 'width';
  const mode = fit ? ' xd-frame--fit' : overflow === 'clip' ? ' xd-frame--clip' : '';
  const zoneClass = `windease-zone xd-root${pans ? ' windease-zone--unclipped' : ''}`;
  return (
    <Provider store={store}>
      <DragProvider>
        <PresetStyle preset={preset} />
        {/* biome-ignore lint/a11y/noStaticElementInteractions: double click is a second entry point for the focusable WindowShade control. */}
        <div
          ref={frameRef}
          className={`xd-frame ${presetClass(preset)}${mode}`}
          data-testid="xd-frame"
          onDoubleClick={shadeFromTitle}
        >
          <TabMoveFocusScope.Provider value={frameRef}>
            <RootFrame rootId={rootId}>
              {(strip) => (
                <Container
                  parentId={rootId}
                  chrome={chrome}
                  viewport={preset.viewport}
                  affordances={true}
                  overlay={({ placements }) => (
                    <>
                      <ReportTopWindow
                        placements={placements}
                        floatingOnly={preset.mechanics.strategy?.startsWith('floating-') ?? false}
                        report={setFront}
                      />
                      {strip}
                    </>
                  )}
                  settleMs={0}
                  className={zoneClass}
                  {...(fit ? { fit } : { scrollRef: frameRef, ...(pans ? { view } : {}) })}
                />
              )}
            </RootFrame>
          </TabMoveFocusScope.Provider>
        </div>
        {pans && (
          <fieldset className="xd-zoom" aria-label="Canvas zoom">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => zoom(0.5)}
              disabled={scale <= 0.125}
            >
              −
            </button>
            <output aria-label="Zoom level">{Math.round(scale * 100)}%</output>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => zoom(2)}
              disabled={scale >= 2}
            >
              +
            </button>
          </fieldset>
        )}
        <Readout rootId={rootId} front={front} stack={preset.mechanics.strategy === 'stack'} />
        <PresetCode preset={preset} clipRoot={fit !== undefined} />
      </DragProvider>
    </Provider>
  );
}

/** Each preset reproduces one real product's layout; pick one and operate it. */
export const Presets: Story = () => {
  const [preset, pick, run] = usePresetPick(PRESETS);
  return (
    <StrategyRegistryProvider strategies={OVERLAP_STRATEGIES}>
      <PresetPicker
        presets={PRESETS}
        value={preset}
        onChange={pick}
        onReset={run.reset}
        testId="xd-preset"
      />
      <PresetInfo preset={preset} />
      <PresetView key={run.key} preset={preset} />
    </StrategyRegistryProvider>
  );
};
