export default { title: 'Exotic / Pack' };

import type { Story } from '@ladle/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { asNodeId, type NodeId } from '../../index.js';
import { STORY_PRESETS } from '../../nuts/pack-scenarios/catalog.js';
import {
  ownStrategy,
  PACK_STRATEGIES,
  PACKERS,
  type PackStrategyId,
  withStrategy,
} from '../../nuts/pack-scenarios/strategies.js';
import { presetToStore } from '../../nuts/preset.js';
import {
  type ChromeMap,
  Container,
  DragProvider,
  type DropIntentContext,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
  useNode,
} from '../index.js';
import './exotic-pack.css';
import './windease.css';
import { nearestInsertIntent } from './nearestDropRect.js';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';

const STRATEGIES = PACK_STRATEGIES as Record<PackStrategyId, never>;

/** `'preset'` runs the strategy the preset names; any other value overrides it. */
type StrategyPick = 'preset' | PackStrategyId;

interface Args {
  scenario: string;
  strategy: StrategyPick;
  /** Container width in px; 0 keeps the width the preset was designed for. */
  width: number;
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className={withMetaClass('exotic-pack__box', node)} data-testid="exotic-box">
      {typeof node.meta?.title === 'string' ? (
        <span className="exotic-pack__label">{node.meta.title}</span>
      ) : null}
    </div>
  ),
};

/** A hatched frame over every box its packer turned, read from the `rotation` channel. */
function TurnedOverlay({ placements, channels }: OverlayContext) {
  if (!channels) return null;
  return [...channels].map(([id, c]) => {
    const rect = c.rotation === 90 ? placements.get(id) : undefined;
    return rect ? (
      <span
        key={id}
        className="exotic-pack__turned"
        data-turned={id}
        title="turned a quarter"
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      />
    ) : null;
  });
}

const EMPTY_STATS = { placed: 0, unplaced: 0, turned: 0, fill: 0 };

function ReportPackStats({
  layout: { placements, channels, unplaced },
  rootId,
  vw,
  vh,
  report,
}: {
  layout: OverlayContext;
  rootId: NodeId;
  vw: number;
  vh: number;
  report: (stats: typeof EMPTY_STATS) => void;
}) {
  const root = useNode(rootId);
  const config = root?.container?.config as { overflowMode?: string } | undefined;
  const fixed = config?.overflowMode === 'unplaced';
  const { area, right, bottom, turned } = useMemo(() => {
    let area = 0;
    let right = 0;
    let bottom = 0;
    let turned = 0;
    for (const rect of placements.values()) {
      area += rect.w * rect.h;
      right = Math.max(right, rect.x + rect.w);
      bottom = Math.max(bottom, rect.y + rect.h);
    }
    if (channels) {
      for (const channel of channels.values()) {
        if (channel.rotation === 90) turned++;
      }
    }
    return { area, right, bottom, turned };
  }, [placements, channels]);
  const capacity = fixed ? vw * vh : right * bottom;
  const fill = capacity > 0 ? (area / capacity) * 100 : 0;
  const count = placements.size;
  const withheld = unplaced?.length ?? 0;
  useLayoutEffect(
    () => report({ placed: count, unplaced: withheld, turned, fill }),
    [report, count, withheld, turned, fill],
  );
  return null;
}

/** Columns read down; every other packer lays boxes along rows. */
const columnDropIntent = (context: DropIntentContext) => nearestInsertIntent(context, 'y');
const rowDropIntent = (context: DropIntentContext) => nearestInsertIntent(context, 'x');

export const Scenarios: Story<Args> = ({ scenario, strategy: pick, width }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [preset, pickPreset, run] = usePresetPick(STORY_PRESETS, scenario, 'scenario');
  const { key: runKey } = run;
  const strategy = pick === 'preset' ? ownStrategy(preset) : pick;
  const vw = width > 0 ? width : preset.viewport.w;
  const vh = preset.viewport.h;
  const activePreset = useMemo(() => withStrategy(preset, strategy), [preset, strategy]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Reset rebuilds the preset store.
  const store = useMemo(() => presetToStore(activePreset), [activePreset, runKey]);
  const rootId = asNodeId(preset.mechanics.id);
  const [stats, setStats] = useState(EMPTY_STATS);

  return (
    <section className="exotic-pack" aria-label="Exotic pack scenario">
      <PresetPicker
        presets={STORY_PRESETS}
        value={preset}
        onChange={pickPreset}
        onReset={run.reset}
      />
      {/* A Provider captures its store on first render, so the key is what swaps it. The picker
          stays outside, or every pick would remount the select the user just used. */}
      <Provider key={`${runKey}:${strategy}`} store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <PresetInfo preset={preset}>
            <p className="preset-info__live">
              <strong>Packed by {strategy}:</strong>{' '}
              <span data-testid="exotic-stats">
                {stats.placed} placed, {stats.unplaced} unplaced, {stats.turned} turned, {vw}px
                wide, fill <span className="exotic-pack__number">{stats.fill.toFixed(1)}%</span>
              </span>
            </p>
          </PresetInfo>
          <PresetStyle preset={preset} />
          <div ref={scrollRef} className={`exotic-pack__viewport ${presetClass(preset)}`}>
            <DragProvider>
              <Container
                parentId={rootId}
                chrome={chrome}
                viewport={{ w: vw, h: vh }}
                scrollRef={scrollRef}
                settleMs={0}
                className="windease-zone windease-zone--unclipped"
                overlay={(layout) => (
                  <>
                    <TurnedOverlay {...layout} />
                    <ReportPackStats
                      layout={layout}
                      rootId={rootId}
                      vw={vw}
                      vh={vh}
                      report={setStats}
                    />
                  </>
                )}
                dropIntent={strategy === 'column' ? columnDropIntent : rowDropIntent}
              />
            </DragProvider>
          </div>
          <PresetCode preset={{ ...activePreset, viewport: { w: vw, h: vh } }} />
        </StrategyRegistryProvider>
      </Provider>
    </section>
  );
};

Scenarios.args = { scenario: 'pinterest-home-feed', strategy: 'preset', width: 0 };

Scenarios.argTypes = {
  scenario: { options: STORY_PRESETS.map((p) => p.id), control: { type: 'select' } },
  strategy: { options: ['preset', ...PACKERS, 'justified'], control: { type: 'radio' } },
  width: { control: { type: 'range', min: 0, max: 2400, step: 10 } },
};
