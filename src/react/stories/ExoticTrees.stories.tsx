export default { title: 'Exotic / Trees' };

import type { Story } from '@ladle/react';
import { type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { asNodeId, type Node, type NodeId } from '../../index.js';
import { type Preset, presetToStore } from '../../nuts/preset.js';
import {
  fromGoldenLayout,
  GOLDEN_PRESET,
  I3_PRESET,
  PRESETS,
  TREE_STRATEGIES,
} from '../../nuts/tree-scenarios/index.js';
import {
  type ChromeMap,
  Container,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useDragHandle,
  useStack,
  useStore,
} from '../index.js';
import '../styles.css';
import './exotic-trees.css';
import { MapInsetsProvider, useReportMapInsets } from './map-insets.js';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';
import { shareLabel } from './share-label.js';
import { TabMoveFocusScope, useMovedTabRef } from './tab-move-focus.js';
import { useRevealSelectedTab } from './tab-reveal.js';
import { tabListName, tabStopOf, usePanelTabIndex } from './tab-stops.js';

function TreeTab({
  id,
  parentId,
  title,
  active,
  tabStop,
  height,
  onPick,
  onNavigate,
}: {
  id: NodeId;
  parentId: NodeId;
  title: string;
  active: boolean;
  tabStop: boolean;
  height: number;
  onPick: () => void;
  onNavigate: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const { ref: gripRef, ...drag } = useDragHandle(id, { touchScroll: 'hold' });
  const ref = useMovedTabRef(id, parentId, gripRef);
  return (
    <button
      {...drag}
      type="button"
      role="tab"
      ref={ref}
      data-story-tab={id}
      className="xt-tab"
      style={{ height }}
      data-testid={`xt-tab-${id}`}
      id={`xt-tab-${id}`}
      aria-controls={active ? `xt-panel-${id}` : undefined}
      aria-selected={active}
      tabIndex={tabStop ? 0 : -1}
      title={title}
      onClick={onPick}
      onKeyDown={onNavigate}
    >
      {title}
    </button>
  );
}

function TabStrip({
  node,
  stacked,
  headerSize,
  tabSize,
  side,
}: {
  node: Node;
  stacked: boolean;
  headerSize: number;
  tabSize: number;
  side: string | undefined;
}) {
  const stack = useStack(node.id);
  const { tabs, activeId, activate, band } = stack;
  const tabStop = tabStopOf(stack);
  const stripRef = useRef<HTMLDivElement>(null);
  const vertical = stacked || side === 'left' || side === 'right';
  useRevealSelectedTab(stripRef, activeId, { axis: vertical ? 'y' : 'x' });
  const height = stacked ? tabSize : headerSize;
  const navigate = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const previous = vertical ? 'ArrowUp' : 'ArrowLeft';
    const next = vertical ? 'ArrowDown' : 'ArrowRight';
    const count = tabs.length;
    let destination: number;
    if (event.key === previous) destination = (index + count - 1) % count;
    else if (event.key === next) destination = (index + 1) % count;
    else if (event.key === 'Home') destination = 0;
    else if (event.key === 'End') destination = count - 1;
    else return;
    const tab = tabs[destination];
    if (!tab) return;
    event.preventDefault();
    activate(tab.id);
    event.currentTarget
      .closest('[role="tablist"]')
      ?.querySelector<HTMLButtonElement>(`[data-testid="xt-tab-${CSS.escape(tab.id)}"]`)
      ?.focus({ preventScroll: true });
  };
  if (!stacked && headerSize === 0) return null;
  return (
    <div
      ref={stripRef}
      className={vertical ? 'xt-tabs xt-tabs--stacked' : 'xt-tabs'}
      style={
        band
          ? { inset: 'auto', left: band.x, top: band.y, width: band.w, height: band.h }
          : { height: vertical ? undefined : height }
      }
      role="tablist"
      aria-label={tabListName(node.meta?.title, tabs)}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
    >
      {tabs.map((tab, index) => (
        <TreeTab
          key={tab.id}
          id={tab.id}
          parentId={node.id}
          title={tab.title}
          active={tab.id === activeId}
          tabStop={tab.id === tabStop}
          height={vertical ? height : (band?.h ?? height)}
          onPick={() => activate(tab.id)}
          onNavigate={(event) => navigate(index, event)}
        />
      ))}
    </div>
  );
}

function useTabPanel(node: Node) {
  const store = useStore();
  const tabIndex = usePanelTabIndex(node.id);
  const parent = node.membership ? store.getNode(node.membership.parentId) : undefined;
  return parent?.container?.strategyId === 'stack'
    ? {
        role: 'tabpanel',
        id: `xt-panel-${node.id}`,
        'aria-labelledby': `xt-tab-${node.id}`,
        tabIndex,
      }
    : {};
}

function TreePane({ node }: { node: Node }) {
  const panel = useTabPanel(node);
  const share = shareLabel(node.membership?.placement?.share);
  return (
    <div
      className={withMetaClass('xt-pane', node)}
      data-focused={node.focus?.state === 'focused' ? '' : undefined}
      {...panel}
    >
      <header className="xt-pane__title" data-testid={`xt-pane-${node.id}`} data-windease-handle>
        {String(node.meta?.title ?? node.id)}
      </header>
      <p className="xt-pane__size">
        {share === undefined ? 'no placement.share' : `placement.share ${share}`}
      </p>
    </div>
  );
}

function TreeGroup({ node }: { node: Node }) {
  const panel = useTabPanel(node);
  const frameRef = useRef<HTMLDivElement | null>(null);
  useReportMapInsets(node.id, frameRef, frameRef);
  const [tabHost, setTabHost] = useState<HTMLDivElement | null>(null);
  const cfg = node.container?.config as
    | { tabs?: string; headerSize?: number; tabSize?: number; side?: string }
    | undefined;
  if (node.container?.strategyId !== 'stack') {
    const axis = (node.container?.config as { axis?: string } | undefined)?.axis ?? 'x';
    return (
      <div
        ref={frameRef}
        className={withMetaClass(`xt-split xt-split--${axis}`, node)}
        data-testid={`xt-group-${node.id}`}
        {...panel}
      >
        <Container parentId={node.id} chrome={chrome} affordances className="xt-fill" />
      </div>
    );
  }
  return (
    <div
      ref={frameRef}
      className={withMetaClass('xt-stack', node)}
      data-testid={`xt-group-${node.id}`}
      {...panel}
    >
      <div ref={setTabHost} />
      <Container
        parentId={node.id}
        chrome={chrome}
        className="xt-fill"
        overlay={() =>
          tabHost
            ? createPortal(
                <TabStrip
                  node={node}
                  stacked={cfg?.tabs === 'stacked'}
                  side={cfg?.side}
                  headerSize={cfg?.headerSize ?? 20}
                  tabSize={cfg?.tabSize ?? cfg?.headerSize ?? 20}
                />,
                tabHost,
              )
            : null
        }
      />
    </div>
  );
}

const chrome: ChromeMap = {
  group: ({ node }) => <TreeGroup node={node} />,
  panel: ({ node }) => <TreePane node={node} />,
};

function TreeProperties({
  preset,
  frameRef,
  savedWorkspace,
}: {
  preset: Preset;
  frameRef: RefObject<HTMLDivElement | null>;
  savedWorkspace: boolean;
}) {
  const [measured, setMeasured] = useState(preset.viewport);
  useEffect(() => {
    const frame = frameRef.current;
    if (savedWorkspace || !frame) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setMeasured({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [frameRef, savedWorkspace]);
  return <PresetCode preset={preset} viewport={savedWorkspace ? preset.viewport : measured} />;
}

function Tree({ preset, restoreSplits }: { preset: Preset; restoreSplits?: string[] }) {
  const store = useMemo(() => presetToStore(preset), [preset]);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const savedWorkspace = preset.id === 'trading-desk-4k';
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={TREE_STRATEGIES}>
        <DragProvider>
          <MapInsetsProvider>
            <PresetInfo preset={preset} />
            <PresetStyle preset={preset} />
            {restoreSplits && (
              <button
                type="button"
                onClick={() => {
                  for (const split of restoreSplits) {
                    store.updateContainerConfig(asNodeId(split), { zoom: undefined });
                  }
                }}
              >
                Restore splits
              </button>
            )}
            <div
              ref={frameRef}
              className={`xt-frame ${presetClass(preset)}${savedWorkspace ? ' xt-frame--saved' : ''}`}
            >
              <TabMoveFocusScope.Provider value={frameRef}>
                <Container
                  parentId={asNodeId(preset.mechanics.id)}
                  chrome={chrome}
                  affordances
                  className="windease-zone xt-zone"
                  {...(savedWorkspace ? { viewport: preset.viewport, scrollRef: frameRef } : {})}
                />
              </TabMoveFocusScope.Provider>
            </div>
            <TreeProperties preset={preset} frameRef={frameRef} savedWorkspace={savedWorkspace} />
            <div className="xt-prose">
              {savedWorkspace ? (
                <p>
                  Scroll across the saved workspace to reach the price ladders and order tickets.
                  Drag a pane by its title to reorder it within its group.
                </p>
              ) : (
                <p>
                  Drag a pane into a container of another kind: a horizontal split into a vertical
                  one, or a split into a tab stack. A tab stack shows the pane it receives and fills
                  its body with it. The pane keeps the <code>placement.share</code> it was saved
                  with, which names its axis, so in a split on the other axis a share of a width is
                  not read as a height. A pane with no share for the split's axis, like one saved as
                  a tab, gets what the shares leave, or the mean share when they leave less than
                  that.
                </p>
              )}
            </div>
          </MapInsetsProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** The i3 workspace from `tree-scenarios/presets/i3.ts`: six nested levels of splith, splitv, tabbed and stacked. */
export const SwayWorkspace: Story = () => <Tree preset={I3_PRESET} />;

/** The Golden Layout IDE config, rows and columns of stacks with percentage sizes. */
export const GoldenLayout: Story = () => <Tree preset={GOLDEN_PRESET} />;

const savedGoldenLayout = fromGoldenLayout(
  {
    dimensions: { borderWidth: 12, headerHeight: 24 },
    root: {
      type: 'row',
      id: 'saved-root',
      content: [
        { type: 'component', title: 'Files', header: { show: false } },
        {
          type: 'column',
          id: 'saved-work',
          content: [
            {
              type: 'stack',
              maximised: true,
              header: { show: 'bottom' },
              content: [
                { type: 'component', title: 'Editor' },
                { type: 'component', title: 'Preview' },
              ],
            },
            { type: 'component', title: 'Terminal' },
          ],
        },
      ],
    },
  },
  {
    id: 'golden-layout-saved',
    source: 'Golden Layout 2.x LayoutConfig',
    stress: 'nested maximised stack, bottom and hidden headers, 12px dividers',
    description:
      'Switch between the editor and preview, then restore the surrounding splits to resize them.',
    viewport: GOLDEN_PRESET.viewport,
  },
);

export const GoldenLayoutSavedArrangement: Story = () => (
  <Tree preset={savedGoldenLayout} restoreSplits={['saved-root', 'saved-work']} />
);

/** Every tree preset, from i3 and Golden Layout to Emacs side windows and the trading desk. */
export const Presets: Story = () => {
  const [preset, pick, run] = usePresetPick(PRESETS);
  return (
    <>
      <PresetPicker presets={PRESETS} value={preset} onChange={pick} onReset={run.reset} />
      <Tree key={run.key} preset={preset} />
    </>
  );
};
