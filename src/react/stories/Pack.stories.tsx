export default { title: 'Pack' };

import type { Story } from '@ladle/react';
import { useMemo } from 'react';
import {
  asNodeId,
  columnStrategy,
  createNode,
  justifiedStrategy,
  Store,
  shelfStrategy,
  skylineStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  type OverlayContext,
  type OverlayRenderer,
  Provider,
  StrategyRegistryProvider,
} from '../index.js';
import './pack.css';
import './windease.css';

const STRATEGIES = {
  shelf: shelfStrategy as never,
  column: columnStrategy as never,
  skyline: skylineStrategy as never,
};

const POCKET_STRATEGIES = { ...STRATEGIES, justified: justifiedStrategy as never };

const ZONE_ID = asNodeId('pack');

/** In no particular order, so `sort` has something to do. */
const BOXES: [number, number][] = [
  [110, 80],
  [60, 50],
  [200, 150],
  [90, 30],
  [70, 140],
  [150, 60],
  [140, 220],
  [80, 70],
  [120, 120],
  [100, 40],
  [60, 90],
  [160, 100],
  [70, 40],
  [90, 180],
];

interface Args {
  strategy: 'shelf' | 'column' | 'skyline';
  width: number;
  gap: number;
  height: number;
  sort: 'none' | 'height' | 'width' | 'area' | 'max-side';
  /** Breaks ties on `sort`; 'none' leaves `sort` a single order. */
  thenBy: 'none' | 'height' | 'width' | 'area' | 'max-side';
  rotate: boolean;
  overflowMode: 'scroll' | 'unplaced';
  columnSizing: 'auto' | 'count' | 'width';
  /** A count in count mode or a width in pixels in width mode. */
  columnSize: number;
  /** Applies to width mode. */
  justify: 'start' | 'center' | 'end';
}

function readoutTop({ placements, viewport }: OverlayContext): number {
  let bottom = viewport?.h ?? 0;
  for (const rect of placements.values()) bottom = Math.max(bottom, rect.y + rect.h);
  return bottom;
}

/** The count readout, and a ↻ on every box the packer turned, read from its
 *  `rotation` channel. */
function PackOverlay(layout: OverlayContext, columnNotice: string | undefined) {
  const { placements, unplaced, channels } = layout;
  const turned = [...(channels ?? [])].filter(([, c]) => c.rotation === 90);
  return (
    <>
      {turned.map(([id]) => {
        const rect = placements.get(id);
        return rect ? (
          <span
            key={id}
            className="pack-demo__turned"
            data-turned={id}
            title="turned a quarter"
            style={{ left: rect.x + rect.w, top: rect.y }}
          >
            ↻
          </span>
        ) : null;
      })}
      <div className="pack-demo__status" style={{ top: readoutTop(layout) }}>
        <p data-testid="pack-readout">
          {placements.size} placed, {unplaced.length} unplaced
          {channels ? `, ${turned.length} turned` : ''}
        </p>
        {columnNotice && <p role="status">{columnNotice}</p>}
      </div>
    </>
  );
}

function PackViewport({
  width,
  height,
  chrome,
  overlay,
}: {
  width: number;
  height: number;
  chrome: ChromeMap;
  overlay: OverlayRenderer;
}) {
  return (
    <div className="pack-demo">
      <div className="pack-demo__viewport" style={{ width, height }}>
        <Container
          parentId={ZONE_ID}
          chrome={chrome}
          viewport={{ w: width, h: height }}
          className="windease-zone windease-zone--unclipped"
          overlay={overlay}
        />
      </div>
    </div>
  );
}

export const PackedBoxes: Story<Args> = ({
  strategy,
  width,
  height,
  gap,
  sort,
  thenBy,
  rotate,
  overflowMode,
  columnSizing,
  columnSize,
  justify,
}) => {
  const columnCount =
    strategy === 'column' && columnSizing === 'count'
      ? Math.min(columnSize, gap > 0 ? Math.max(1, Math.ceil(width / gap)) : columnSize)
      : undefined;
  const columnNotice =
    columnCount !== undefined && columnCount < columnSize
      ? `Only ${columnCount} of the requested ${columnSize} columns fit at this width and gap.`
      : undefined;
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE_ID,
        container: {
          strategyId: strategy,
          config: {
            gap,
            sort: sort !== 'none' && thenBy !== 'none' ? [sort, thenBy] : sort,
            rotate,
            overflowMode,
            ...(columnCount !== undefined ? { cols: columnCount } : {}),
            ...(strategy === 'column' && columnSizing === 'width'
              ? { columnWidth: columnSize, justify }
              : {}),
          },
        },
      }),
    );
    s.showNode(ZONE_ID);
    BOXES.forEach(([w, h], i) => {
      const id = asNodeId(`box-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: ZONE_ID,
          hints: { preferredSize: { w, h } },
          meta: { title: `${w}×${h}` },
        }),
      );
      s.showNode(id);
    });
    return s;
  }, [
    strategy,
    gap,
    sort,
    thenBy,
    rotate,
    overflowMode,
    columnSizing,
    columnSize,
    columnCount,
    justify,
  ]);
  // A Provider captures its store on first render, so without this key every control above
  // builds a store nothing reads and the zone keeps showing the first one.
  const storeKey = [
    strategy,
    gap,
    sort,
    thenBy,
    rotate,
    overflowMode,
    columnSizing,
    columnSize,
    columnCount,
    justify,
  ].join(':');

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <div className="windease-panel" data-testid="pack-box">
          <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
        </div>
      ),
    }),
    [],
  );

  return (
    <Provider key={storeKey} store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <PackViewport
          width={width}
          height={height}
          chrome={chrome}
          overlay={(layout) => PackOverlay(layout, columnNotice)}
        />
      </StrategyRegistryProvider>
    </Provider>
  );
};

PackedBoxes.args = {
  strategy: 'skyline',
  width: 480,
  height: 360,
  gap: 8,
  sort: 'none',
  thenBy: 'none',
  rotate: false,
  overflowMode: 'scroll',
  columnSizing: 'auto',
  columnSize: 3,
  justify: 'start',
};

PackedBoxes.argTypes = {
  strategy: { options: ['shelf', 'column', 'skyline'], control: { type: 'radio' } },
  width: { control: { type: 'range', min: 160, max: 900, step: 10 } },
  height: { control: { type: 'range', min: 120, max: 900, step: 10 } },
  gap: { control: { type: 'range', min: 0, max: 32, step: 1 } },
  sort: {
    options: ['none', 'height', 'width', 'area', 'max-side'],
    control: { type: 'radio' },
  },
  thenBy: {
    options: ['none', 'height', 'width', 'area', 'max-side'],
    control: { type: 'radio' },
  },
  rotate: { control: { type: 'boolean' } },
  overflowMode: { options: ['scroll', 'unplaced'], control: { type: 'radio' } },
  columnSizing: { options: ['auto', 'count', 'width'], control: { type: 'radio' } },
  columnSize: {
    description: 'Column count or width in pixels, according to column sizing.',
    control: { type: 'range', min: 1, max: 240, step: 1 },
  },
  justify: {
    description: 'Column width mode only.',
    options: ['start', 'center', 'end'],
    control: { type: 'radio' },
  },
};

interface PocketArgs {
  strategy: 'shelf' | 'column' | 'skyline' | 'justified';
  width: number;
  height: number;
  gap: number;
  /** Both sides under this go to the pocket; 0 turns the pocket off. */
  pocketUnder: number;
  /** How many small boxes to add to the wall. */
  smalls: number;
}

/** Outlines the pocket — the hull of every box carrying a `pocket` channel. */
function PocketOverlay(layout: OverlayContext) {
  const { placements, unplaced, channels } = layout;
  const ids = [...(channels ?? [])].filter(([, c]) => c.pocket === 1).map(([id]) => id);
  const rects = ids.map((id) => placements.get(id)).filter((r) => r !== undefined);
  const box = rects.length
    ? {
        x: Math.min(...rects.map((r) => r.x)),
        y: Math.min(...rects.map((r) => r.y)),
        right: Math.max(...rects.map((r) => r.x + r.w)),
        bottom: Math.max(...rects.map((r) => r.y + r.h)),
      }
    : null;
  return (
    <>
      {box ? (
        <div
          className="pack-demo__pocket"
          data-testid="pack-pocket"
          style={{ left: box.x, top: box.y, width: box.right - box.x, height: box.bottom - box.y }}
        />
      ) : null}
      <p
        className="pack-demo__readout"
        data-testid="pocket-readout"
        style={{ top: readoutTop(layout) }}
      >
        {placements.size} placed, {unplaced.length} unplaced, {ids.length} pocketed
        {box && ' (dashed outline)'}
      </p>
    </>
  );
}

/** Small boxes, in a jumble of sizes the packers would otherwise scatter. */
const SMALL_BOXES: [number, number][] = [
  [28, 24],
  [20, 20],
  [34, 30],
  [24, 36],
  [30, 22],
  [22, 28],
  [36, 26],
  [26, 32],
  [32, 20],
  [20, 34],
  [30, 30],
  [24, 24],
];

export const Pocket: Story<PocketArgs> = ({
  strategy,
  width,
  height,
  gap,
  pocketUnder,
  smalls,
}) => {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE_ID,
        container: {
          strategyId: strategy,
          config: {
            gap,
            ...(strategy === 'justified' ? { rowHeight: 120 } : {}),
            ...(pocketUnder > 0 ? { pocket: { w: pocketUnder, h: pocketUnder } } : {}),
          },
        },
      }),
    );
    s.showNode(ZONE_ID);
    const boxes: [number, number][] = [...BOXES.slice(0, 6), ...SMALL_BOXES.slice(0, smalls)];
    boxes.forEach(([w, h], i) => {
      const id = asNodeId(`box-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: ZONE_ID,
          hints: { preferredSize: { w, h } },
          meta: { title: `${w}×${h}` },
        }),
      );
      s.showNode(id);
    });
    return s;
  }, [strategy, gap, pocketUnder, smalls]);
  const storeKey = [strategy, gap, pocketUnder, smalls].join(':');

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => {
        const size = node.hints?.preferredSize;
        const small = size && Math.max(size.w, size.h) <= 36;
        const title = String(node.meta?.title ?? node.id);
        return (
          <div className="windease-panel" data-testid="pocket-box">
            {small ? (
              <span className="pack-demo__size-label">
                <span>{size.w}×</span>
                <span>{size.h}</span>
              </span>
            ) : (
              <header className="windease-panel__title">{title}</header>
            )}
          </div>
        );
      },
    }),
    [],
  );

  return (
    <Provider key={storeKey} store={store}>
      <StrategyRegistryProvider strategies={POCKET_STRATEGIES}>
        <PackViewport width={width} height={height} chrome={chrome} overlay={PocketOverlay} />
      </StrategyRegistryProvider>
    </Provider>
  );
};

Pocket.args = {
  strategy: 'shelf',
  width: 480,
  height: 360,
  gap: 8,
  pocketUnder: 40,
  smalls: 8,
};

Pocket.argTypes = {
  strategy: {
    options: ['shelf', 'column', 'skyline', 'justified'],
    control: { type: 'radio' },
  },
  width: { control: { type: 'range', min: 240, max: 900, step: 10 } },
  height: { control: { type: 'range', min: 160, max: 900, step: 10 } },
  gap: { control: { type: 'range', min: 0, max: 32, step: 1 } },
  pocketUnder: { control: { type: 'range', min: 0, max: 80, step: 4 } },
  smalls: { control: { type: 'range', min: 0, max: 12, step: 1 } },
};
