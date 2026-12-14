export default { title: 'Exotic / Trees' };

import type { Story } from '@ladle/react';
import { useMemo, useRef } from 'react';
import { asNodeId, type NodeId } from '../../index.js';
import { type Preset, presetToStore } from '../../nuts/preset.js';
import {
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
} from '../index.js';
import '../styles.css';
import './exotic-trees.css';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';
import { shareLabel } from './share-label.js';

function TreeTab({
  id,
  title,
  active,
  height,
  onPick,
}: {
  id: NodeId;
  title: string;
  active: boolean;
  height: number;
  onPick: () => void;
}) {
  const drag = useDragHandle(id);
  return (
    <button
      {...drag}
      type="button"
      role="tab"
      className="xt-tab"
      style={{ height, touchAction: 'none' }}
      data-testid={`xt-tab-${id}`}
      aria-selected={active}
      onClick={onPick}
    >
      {title}
    </button>
  );
}

function TabStrip({
  id,
  stacked,
  headerSize,
  tabSize,
}: {
  id: NodeId;
  stacked: boolean;
  headerSize: number;
  tabSize: number;
}) {
  const { tabs, activeId, activate } = useStack(id);
  const height = stacked ? tabSize : headerSize;
  return (
    <div
      className={stacked ? 'xt-tabs xt-tabs--stacked' : 'xt-tabs'}
      style={{ height: stacked ? undefined : height }}
      role="tablist"
    >
      {tabs.map((tab) => (
        <TreeTab
          key={tab.id}
          id={tab.id}
          title={tab.title}
          active={tab.id === activeId}
          height={height}
          onPick={() => activate(tab.id)}
        />
      ))}
    </div>
  );
}

const chrome: ChromeMap = {
  group: ({ node }) => {
    const stack = node.container?.strategyId === 'stack';
    const cfg = node.container?.config as
      | { tabs?: string; headerSize?: number; tabSize?: number }
      | undefined;
    if (stack) {
      return (
        <div className={withMetaClass('xt-stack', node)} data-testid={`xt-group-${node.id}`}>
          <TabStrip
            id={node.id}
            stacked={cfg?.tabs === 'stacked'}
            headerSize={cfg?.headerSize ?? 20}
            tabSize={cfg?.tabSize ?? cfg?.headerSize ?? 20}
          />
          <Container parentId={node.id} chrome={chrome} className="xt-fill" />
        </div>
      );
    }
    const axis = (node.container?.config as { axis?: string } | undefined)?.axis ?? 'x';
    return (
      <div
        className={withMetaClass(`xt-split xt-split--${axis}`, node)}
        data-testid={`xt-group-${node.id}`}
      >
        <Container parentId={node.id} chrome={chrome} affordances className="xt-fill" />
      </div>
    );
  },
  panel: ({ node }) => {
    const share = shareLabel(node.membership?.placement?.share);
    return (
      <div className={withMetaClass('xt-pane', node)}>
        <header className="xt-pane__title" data-testid={`xt-pane-${node.id}`} data-windease-handle>
          {String(node.meta?.title ?? node.id)}
        </header>
        <p className="xt-pane__size">
          {share === undefined ? 'no placement.share' : `placement.share ${share}`}
        </p>
      </div>
    );
  },
};

function Tree({ preset }: { preset: Preset }) {
  const store = useMemo(() => presetToStore(preset), [preset]);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const savedWorkspace = preset.id === 'trading-desk-4k';
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={TREE_STRATEGIES}>
        <DragProvider>
          <PresetInfo preset={preset} />
          <PresetStyle preset={preset} />
          <div
            ref={frameRef}
            className={`xt-frame ${presetClass(preset)}${savedWorkspace ? ' xt-frame--saved' : ''}`}
          >
            <Container
              parentId={asNodeId(preset.mechanics.id)}
              chrome={chrome}
              affordances
              className="windease-zone xt-zone"
              {...(savedWorkspace ? { viewport: preset.viewport, scrollRef: frameRef } : {})}
            />
          </div>
          <PresetCode preset={preset} />
          <div className="xt-prose">
            <p>
              Drag a pane into a container of another kind: a horizontal split into a vertical one,
              or a split into a tab stack. A tab stack shows the pane it receives and fills its body
              with it. The pane keeps the <code>placement.share</code> it was saved with, which
              names its axis, so in a split on the other axis a share of a width is not read as a
              height. A pane with no share for the split's axis, like one saved as a tab, gets what
              the shares leave, or the mean share when they leave less than that.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** The i3 workspace from `tree-scenarios/presets/i3.ts`: six nested levels of splith, splitv, tabbed and stacked. */
export const SwayWorkspace: Story = () => <Tree preset={I3_PRESET} />;

/** The Golden Layout IDE config, rows and columns of stacks with percentage sizes. */
export const GoldenLayout: Story = () => <Tree preset={GOLDEN_PRESET} />;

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
