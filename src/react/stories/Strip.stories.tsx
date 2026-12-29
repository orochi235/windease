export default { title: 'Strip' };

import type { Story } from '@ladle/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  createNode,
  type Node,
  Store,
  stackStrategy,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  Provider,
  StrategyRegistryProvider,
  useStack,
} from '../index.js';
import { useLayoutContext } from '../LayoutContext.js';
import './windease.css';
import './strip.css';
import { shareLabel } from './share-label.js';
import { moveTab } from './tab-keys.js';

const STRATEGIES = {
  strip: stripStrategy as never,
};

function makeStripStore(axis: 'x' | 'y', sizes: number[]): Store {
  const s = new Store();
  const zoneId = asNodeId(`strip-${axis}`);
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis, gap: 6, padding: 6 } },
      id: zoneId,
    }),
  );
  sizes.forEach((size, i) => {
    const id = asNodeId(`tool-${axis}-${i + 1}`);
    const preferredSize = axis === 'x' ? { w: size, h: 0 } : { w: 0, h: size };
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: zoneId,
        hints: { preferredSize },
        meta: {
          title: axis === 'x' ? `x (w=${size})` : `y (h=${size})`,
        },
      }),
    );
    s.showNode(id);
  });
  return s;
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="windease-panel">
      <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
    </div>
  ),
};

export const HorizontalStrip: Story = () => {
  const store = useMemo(() => makeStripStore('x', [80, 120, 160, 100]), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 600, height: 100 }}>
          <Container
            parentId={asNodeId('strip-x')}
            chrome={chrome}
            viewport={{ w: 600, h: 100 }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

export const VerticalStrip: Story = () => {
  const store = useMemo(() => makeStripStore('y', [60, 90, 60, 120]), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 220, height: 420 }}>
          <Container
            parentId={asNodeId('strip-y')}
            chrome={chrome}
            viewport={{ w: 220, h: 420 }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const SHARES_ZONE = asNodeId('strip-shares');
const SHARES = [
  ['nav', 0.2],
  ['editor', 0.5],
  ['inspector', 0.3],
] as const;

function makeSharesStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', gap: 6, padding: 6 } },
      id: SHARES_ZONE,
    }),
  );
  for (const [name, share] of SHARES) {
    const id = asNodeId(name);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: SHARES_ZONE,
        hints: { minSize: { w: 40, h: 0 } },
        placement: { share: { w: share } },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

const sharesChrome: ChromeMap = {
  panel: ({ node }) => {
    const label = shareLabel(node.membership?.placement?.share);
    return (
      <div className="windease-panel">
        <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
        <span className="strip-readout" data-share={label ?? ''}>
          share {label ?? 'none'}
        </span>
      </div>
    );
  },
};

/**
 * Panes sized by `placement.share`: drag a seam, then change the width. The
 * drag writes shares back, so the row keeps its proportions at any width.
 */
export const Shares: Story = () => {
  const store = useMemo(makeSharesStore, []);
  const [width, setWidth] = useState(720);
  const [mode, setMode] = useState<'redistribute' | 'neighbor'>('redistribute');
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-controls">
          <label>
            width{' '}
            <input
              type="range"
              min={240}
              max={1200}
              value={width}
              data-testid="share-width"
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <label>
            resizeMode{' '}
            <select
              value={mode}
              data-testid="share-mode"
              onChange={(e) => {
                const next = e.target.value as typeof mode;
                setMode(next);
                store.updateContainerConfig(SHARES_ZONE, { resizeMode: next });
              }}
            >
              <option value="redistribute">redistribute</option>
              <option value="neighbor">neighbor</option>
            </select>
          </label>
          <span className="strip-readout">{width}px</span>
        </div>
        <div className="strip-stage">
          <Container
            parentId={SHARES_ZONE}
            chrome={sharesChrome}
            viewport={{ w: width, h: 120 }}
            className="windease-zone"
            affordances
          />
        </div>
        <p className="strip-hint">
          Each pane stores a fraction of the row rather than pixels. Drag a seam and the panes it
          resizes store new shares. Moving the width slider applies those proportions within the
          panes' minimum sizes.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const FILL_ZONE = asNodeId('strip-fill');
const FILL_PANES = [
  ['files', { size: { w: 180 } }],
  ['main', { fill: true }],
  ['outline', { size: { w: 160 } }],
] as const;

function makeFillStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: 6, padding: 6, resizeMode: 'neighbor' },
      },
      id: FILL_ZONE,
    }),
  );
  for (const [name, placement] of FILL_PANES) {
    const id = asNodeId(name);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: FILL_ZONE,
        placement,
        hints: { minSize: { w: 80, h: 0 } },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

/**
 * `main` states `placement.fill`, so it takes what the two sidebars leave at
 * every width, however often the seams beside it are dragged. The line below
 * is what an app would save: it is written once a drag or key press ends, from
 * `seam.resized`.
 */
export const FillPane: Story = () => {
  const store = useMemo(makeFillStore, []);
  const [width, setWidth] = useState(720);
  const [saves, setSaves] = useState({ count: 0, last: '' });
  useEffect(
    () =>
      store.events.on('seam.resized', ({ resized }) => {
        const widths = resized.map((id) => {
          const size = store.truth.getPlacement(id).size as { w?: number } | undefined;
          return `${id} ${Math.round(size?.w ?? 0)}`;
        });
        setSaves(({ count }) => ({ count: count + 1, last: widths.join(', ') }));
      }),
    [store],
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-controls">
          <label>
            width{' '}
            <input
              type="range"
              min={300}
              max={1200}
              value={width}
              data-testid="fill-width"
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <span className="strip-readout">{width}px</span>
        </div>
        <div className="strip-stage">
          <Container
            parentId={FILL_ZONE}
            chrome={chrome}
            viewport={{ w: width, h: 120 }}
            className="windease-zone"
            affordances
          />
        </div>
        <p className="strip-hint">
          Saved <span data-testid="fill-saves">{saves.count}</span> times
          {saves.count > 0 && (
            <>
              , last <span data-testid="fill-last">{saves.last}</span>
            </>
          )}
          . Drag a seam, then move the width slider: main takes the difference.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const JUSTIFY_ZONE = asNodeId('strip-justify');
type Justify = 'start' | 'center' | 'end' | 'between';

function makeJustifyStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: 6, padding: 6, fill: true },
      },
      id: JUSTIFY_ZONE,
    }),
  );
  for (const name of ['inbox', 'docs', 'music']) {
    const id = asNodeId(`tab-${name}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: JUSTIFY_ZONE,
        hints: { maxSize: { w: 160, h: 0 } },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

type JustifyRow = 'capped' | 'full' | 'shared';
const JUSTIFY_TABS = ['inbox', 'docs', 'music'].map((name) => asNodeId(`tab-${name}`));

/** Restates every tab for `row`: capped at 160px, filling the 776px row with
 *  pixel sizes, or a 256px docs between two shares. */
function setJustifyRow(store: Store, row: JustifyRow): void {
  store.transact(() => {
    JUSTIFY_TABS.forEach((id, i) => {
      store.setHints(id, {
        maxSize: row === 'capped' ? { w: 160, h: 0 } : undefined,
      });
      const middle = i === 1;
      store.patchPlacement(id, {
        size:
          row === 'full'
            ? { w: middle ? 264 : 256 }
            : row === 'shared' && middle
              ? { w: 256 }
              : undefined,
        share: row === 'shared' && !middle ? 1 : undefined,
      });
    });
  }, 'row');
}

/**
 * Three tabs held at a 160px cap leave most of the row empty; `justify` says
 * where that space goes. Drag a seam under each: it stays under the pointer.
 * The row select fills the row instead, with pixel sizes or with shares on
 * either side of docs.
 */
export const Justify: Story = () => {
  const store = useMemo(makeJustifyStore, []);
  const [justify, setJustify] = useState<Justify>('start');
  const [row, setRow] = useState<JustifyRow>('capped');
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-controls">
          <label>
            justify{' '}
            <select
              value={justify}
              data-testid="justify"
              onChange={(e) => {
                const next = e.target.value as Justify;
                setJustify(next);
                store.updateContainerConfig(JUSTIFY_ZONE, { justify: next });
              }}
            >
              <option value="start">start</option>
              <option value="center">center</option>
              <option value="end">end</option>
              <option value="between">between</option>
            </select>
          </label>
          <label>
            row{' '}
            <select
              value={row}
              data-testid="row"
              onChange={(e) => {
                const next = e.target.value as JustifyRow;
                setRow(next);
                setJustifyRow(store, next);
              }}
            >
              <option value="capped">capped at 160px</option>
              <option value="full">full</option>
              <option value="shared">shares around docs</option>
            </select>
          </label>
        </div>
        <Container
          parentId={JUSTIFY_ZONE}
          chrome={chrome}
          viewport={{ w: 800, h: 60 }}
          className="windease-zone"
          affordances
        />
      </StrategyRegistryProvider>
    </Provider>
  );
};

const STEP_ZONE = asNodeId('strip-step');
const CELL = 12;
/** Sixty cells and five pixels over, so the remainder has somewhere to go. */
const STEP_W = 60 * CELL + 5;

function makeStepStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', fill: true, resizeMode: 'neighbor', step: CELL },
      },
      id: STEP_ZONE,
    }),
  );
  for (const name of ['shell', 'editor', 'logs']) {
    const id = asNodeId(`step-${name}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: STEP_ZONE,
        hints: { minSize: { w: 4 * CELL, h: 0 } },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

function StepPane({ node }: { node: Node }) {
  const w = useLayoutContext().placements.get(node.id)?.w;
  const cols = w === undefined ? undefined : Math.floor(w / CELL);
  const spare = w === undefined ? 0 : Number((w % CELL).toFixed(2));
  return (
    <div className="windease-panel">
      <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
      <span className="strip-readout" data-cols={cols}>
        {cols === undefined ? '' : `${cols} cols${spare ? ` + ${spare}px` : ''}`}
      </span>
    </div>
  );
}

const stepChrome: ChromeMap = { panel: ({ node }) => <StepPane node={node} /> };

/**
 * Panes sized in 12px cells, the way tmux sizes in characters. A seam drag
 * lands on whole cells; the last fill pane takes the 5px no cell covers.
 */
export const Steps: Story = () => {
  const store = useMemo(makeStepStore, []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-stage">
          <Container
            parentId={STEP_ZONE}
            chrome={stepChrome}
            viewport={{ w: STEP_W, h: 120 }}
            className="windease-zone"
            affordances
          />
        </div>
        <p className="strip-hint">
          <code>step: {CELL}</code>. Drag a seam and it lands on whole {CELL}px cells; focus one and
          each arrow press moves it a cell. The row is {STEP_W}px, five pixels past sixty cells, and
          the last fill pane carries those five.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const ZOOM_ZONE = asNodeId('strip-zoom');
const ZOOM_PANES = ['shell', 'editor', 'logs'] as const;
const ZOOM_STRATEGIES = { strip: stripStrategy as never, stack: stackStrategy as never };

function makeZoomStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: {
          axis: 'x',
          gap: 6,
          padding: 6,
          fill: true,
          resizeMode: 'neighbor',
          headerSize: 28,
        },
      },
      id: ZOOM_ZONE,
    }),
  );
  for (const name of ZOOM_PANES) {
    const id = asNodeId(`zoom-${name}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: ZOOM_ZONE,
        hints: { minSize: { w: 60, h: 0 } },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

function ZoomStackTabs({ prefix }: { prefix: string }) {
  const { tabs, activeId, activate, band } = useStack(ZOOM_ZONE);
  if (!band) return null;
  return (
    <div
      className="strip-zoom-tabs"
      role="tablist"
      aria-label="Stack panes"
      style={{ left: band.x, top: band.y, width: band.w, height: band.h }}
      onKeyDown={moveTab}
    >
      {tabs.map(({ id, title }) => (
        <button
          key={id}
          id={`${prefix}-tab-${id}`}
          type="button"
          role="tab"
          aria-controls={id === activeId ? `${prefix}-panel-${id}` : undefined}
          aria-selected={id === activeId}
          tabIndex={id === activeId ? 0 : -1}
          onClick={() => activate(id)}
        >
          {title}
        </button>
      ))}
    </div>
  );
}

/**
 * `zoom` names one child that fills the container while the rest keep their
 * sizes to return to, like tmux's prefix-z. Switch the zone to `stack` and a
 * zoomed child covers the tab band too.
 */
export const Zoom: Story = () => {
  const store = useMemo(makeZoomStore, []);
  const prefix = useId();
  const [zoom, setZoom] = useState<string | undefined>(undefined);
  const [strategy, setStrategy] = useState<'strip' | 'stack'>('strip');
  const stackChrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <div
          className="windease-panel"
          role="tabpanel"
          id={`${prefix}-panel-${node.id}`}
          aria-labelledby={`${prefix}-tab-${node.id}`}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the selected panel has no focusable children.
          tabIndex={0}
        >
          <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
        </div>
      ),
    }),
    [prefix],
  );
  const zoomTo = (id: string | undefined) => {
    setZoom(id);
    store.updateContainerConfig(ZOOM_ZONE, { zoom: id });
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={ZOOM_STRATEGIES}>
        <div className="strip-controls">
          <label>
            strategy{' '}
            <select
              value={strategy}
              data-testid="zoom-strategy"
              onChange={(e) => {
                const next = e.target.value as typeof strategy;
                setStrategy(next);
                store.setStrategy(ZOOM_ZONE, next);
              }}
            >
              <option value="strip">strip</option>
              <option value="stack">stack</option>
            </select>
          </label>
          <fieldset className="strip-zoom">
            <legend>zoom</legend>
            {[undefined, ...ZOOM_PANES.map((n) => `zoom-${n}`)].map((id) => (
              <button
                key={id ?? 'none'}
                type="button"
                aria-pressed={zoom === id}
                data-testid={`zoom-${id ?? 'none'}`}
                onClick={() => zoomTo(id)}
              >
                {id ? id.slice('zoom-'.length) : 'none'}
              </button>
            ))}
          </fieldset>
        </div>
        <div className="strip-stage">
          <Container
            parentId={ZOOM_ZONE}
            chrome={strategy === 'stack' && zoom === undefined ? stackChrome : chrome}
            viewport={{ w: 720, h: 160 }}
            className="windease-zone"
            affordances
            overlay={strategy === 'stack' ? <ZoomStackTabs prefix={prefix} /> : null}
          />
        </div>
        <p className="strip-hint">
          Drag a seam, zoom a pane, then zoom <b>none</b>: the row comes back at the sizes you left
          it. Under <code>stack</code> the zone reserves a 28px tab band; a zoomed child covers it.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const STICKY_ZONE = asNodeId('strip-sticky');
const PINNED_TABS = ['mail', 'chat'];
const OPEN_TABS = Array.from({ length: 10 }, (_, i) => `page ${i + 1}`);

function makeStickyStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: 4, padding: 4, overflowMode: 'scroll', resizable: false },
      },
      id: STICKY_ZONE,
    }),
  );
  const tabs = [
    ...PINNED_TABS.map((name) => ({ name, w: 44, sticky: true })),
    ...OPEN_TABS.map((name) => ({ name, w: 140, sticky: false })),
  ];
  for (const { name, w, sticky } of tabs) {
    const id = asNodeId(`sticky-${name.replace(' ', '-')}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: STICKY_ZONE,
        placement: { size: { w }, ...(sticky ? { sticky: true } : {}) },
        meta: { title: name },
      }),
    );
    s.showNode(id);
  }
  return s;
}

const stickyChrome: ChromeMap = {
  panel: ({ node }) => (
    <div
      className={`windease-panel strip-tab${node.membership?.placement?.sticky ? ' is-sticky' : ''}`}
    >
      {String(node.meta?.title ?? node.id)}
    </div>
  ),
};

/**
 * `placement.sticky` under `overflowMode: 'scroll'`: the two pinned tabs stay
 * at the start of the bar while the rest scroll under them, as in Firefox.
 */
export const StickyTabs: Story = () => {
  const store = useMemo(makeStickyStore, []);
  const scrollRef = useRef<HTMLElement | null>(null);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <section
          ref={scrollRef}
          className="strip-scroller"
          data-testid="sticky-scroller"
          aria-label="Scrollable tabs"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need a tab stop to scroll the region.
          tabIndex={0}
        >
          <Container
            parentId={STICKY_ZONE}
            chrome={stickyChrome}
            viewport={{ w: 600, h: 40 }}
            scrollRef={scrollRef}
            className="windease-zone"
          />
        </section>
        <p className="strip-hint">
          Scroll the tab bar sideways. <b>mail</b> and <b>chat</b> set <code>placement.sticky</code>
          , so they hold at the start while the pages slide under them. The strategy never sees the
          scroll; it reports where each sticky tab sticks, and the container holds it there as the
          scroll changes.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const OVERSIZE_ZONE = asNodeId('strip-oversize');
type Oversize = 'clamp' | 'overflow';

function makeOversizeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'y', overflowMode: 'unplaced' } },
      id: OVERSIZE_ZONE,
    }),
  );
  for (const [name, h] of [
    ['log', 420],
    ['notes', 100],
  ] as const) {
    const id = asNodeId(`oversize-${name}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: OVERSIZE_ZONE,
        placement: { size: { h } },
        meta: { title: `${name} (h=${h})` },
      }),
    );
    s.showNode(id);
  }
  return s;
}

/**
 * `overflowMode: 'unplaced'` with a first pane taller than the zone. It is
 * placed either way; `oversize` says whether it is held to the zone or laid
 * out in full for the wrapper to scroll to.
 */
export const OversizedFirstPane: Story = () => {
  const store = useMemo(makeOversizeStore, []);
  const [oversize, setOversize] = useState<Oversize>('clamp');
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-controls">
          <label>
            oversize{' '}
            <select
              value={oversize}
              data-testid="oversize"
              onChange={(e) => {
                const next = e.target.value as Oversize;
                setOversize(next);
                store.updateContainerConfig(OVERSIZE_ZONE, { oversize: next });
              }}
            >
              <option value="clamp">clamp</option>
              <option value="overflow">overflow</option>
            </select>
          </label>
        </div>
        <section
          className="strip-oversize-scroller"
          data-testid="oversize-scroller"
          aria-label="Oversized pane"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need a tab stop to scroll the region.
          tabIndex={0}
        >
          <Container
            parentId={OVERSIZE_ZONE}
            chrome={chrome}
            viewport={{ w: 260, h: 240 }}
            className="windease-zone"
          />
        </section>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const LIMITS_ROOT = asNodeId('limits-root');
const LIMITS_GROUP = asNodeId('limits-group');
const LIMITS_PANE = asNodeId('limits-code');

function makeLimitsStore(): Store {
  const s = new Store();
  const add = (input: Parameters<typeof createNode>[0]) => {
    const node = createNode({ kind: 'panel', focus: true, ...input });
    s.registerNode(node);
    s.showNode(node.id);
  };
  const row = { axis: 'x', fill: true, gap: 5, resizeMode: 'neighbor' };
  add({ id: LIMITS_ROOT, kind: 'zone', container: { strategyId: 'strip', config: row } });
  add({
    id: LIMITS_GROUP,
    kind: 'group',
    parentId: LIMITS_ROOT,
    placement: { size: { w: 420 } },
    container: { strategyId: 'strip', config: row },
  });
  add({ id: asNodeId('limits-notes'), parentId: LIMITS_ROOT, meta: { title: 'notes' } });
  add({
    id: LIMITS_PANE,
    parentId: LIMITS_GROUP,
    hints: { minSize: { w: 160, h: 0 } },
    meta: { title: 'code' },
  });
  add({
    id: asNodeId('limits-docs'),
    parentId: LIMITS_GROUP,
    hints: { minSize: { w: 100, h: 0 } },
    meta: { title: 'docs, 100 px at least' },
  });
  return s;
}

/** The outer seam stops where the two panes inside the group would pass their own minimums. */
export const NestedLimits: Story = () => {
  const store = useMemo(makeLimitsStore, []);
  const [least, setLeast] = useState(160);
  const nested: ChromeMap = {
    ...chrome,
    group: ({ node }) => (
      <Container parentId={node.id} chrome={chrome} className="windease-zone" affordances />
    ),
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <label>
          code needs{' '}
          <input
            type="range"
            min={40}
            max={300}
            step={20}
            value={least}
            onChange={(event) => {
              const w = Number(event.target.value);
              setLeast(w);
              store.setHints(LIMITS_PANE, { minSize: { w, h: 0 } });
            }}
          />{' '}
          <output>{least} px</output>
        </label>
        <div style={{ width: 720, height: 240 }}>
          <Container
            parentId={LIMITS_ROOT}
            chrome={nested}
            viewport={{ w: 720, h: 240 }}
            className="windease-zone"
            affordances
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const REACH_ZONE = asNodeId('strip-reach');
const REACH_NAMES = ['files', 'editor', 'docs', 'logs', 'search'] as const;
type ReachPaneSpec = {
  size?: number;
  share?: number;
  min?: number;
  max?: number;
  locked?: boolean;
};
type ReachConfig = {
  resizeMode: 'redistribute' | 'neighbor';
  justify: Justify;
  overflowMode: 'squeeze' | 'scroll' | 'unplaced' | 'overlap';
  step: number | undefined;
};
type ReachRow = { panes: ReachPaneSpec[]; config: ReachConfig; width: number; gap: number };

/**
 * Rows to try seams on. `mixed` is a plain one. The others are rows a closed-form
 * limit got wrong: a crowded stepped row whose End passed its limit, a stepped
 * end-aligned overlapping row, and a stepped scrolling row whose rounding
 * resized its locked pane.
 */
const REACH_ROWS: Record<string, ReachRow> = {
  mixed: {
    panes: [
      { size: 180, min: 120 },
      { share: 2, min: 160 },
      { size: 150, min: 90, max: 260 },
      { share: 1, min: 70 },
    ],
    config: {
      resizeMode: 'redistribute',
      justify: 'start',
      overflowMode: 'squeeze',
      step: undefined,
    },
    width: 760,
    gap: 6,
  },
  crowded: {
    panes: [
      { size: 275, min: 84 },
      {},
      { size: 265, max: 208 },
      { share: 4, min: 127 },
      { size: 318, min: 138 },
    ],
    config: { resizeMode: 'redistribute', justify: 'start', overflowMode: 'squeeze', step: 8 },
    width: 510,
    gap: 0,
  },
  'stepped overlap': {
    panes: [
      { size: 230, max: 185 },
      { share: 3, min: 46 },
      { size: 115, min: 127, max: 309 },
      { share: 3, max: 334 },
      { share: 2 },
    ],
    config: { resizeMode: 'redistribute', justify: 'end', overflowMode: 'overlap', step: 8 },
    width: 710,
    gap: 0,
  },
  'locked scroll': {
    panes: [{}, { size: 54, min: 60, max: 174 }, { min: 49 }, { locked: true }],
    config: { resizeMode: 'redistribute', justify: 'start', overflowMode: 'scroll', step: 8 },
    width: 764,
    gap: 4,
  },
};

function makeReachStore(row: ReachRow): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: row.gap, fill: true, ...row.config },
      },
      id: REACH_ZONE,
    }),
  );
  row.panes.forEach((pane, i) => {
    const id = asNodeId(`reach-${REACH_NAMES[i]}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: REACH_ZONE,
        hints: {
          ...(pane.min === undefined ? {} : { minSize: { w: pane.min, h: 0 } }),
          ...(pane.max === undefined ? {} : { maxSize: { w: pane.max, h: 0 } }),
        },
        meta: { title: REACH_NAMES[i] },
      }),
    );
    if (pane.size !== undefined) s.patchPlacement(id, { size: { w: pane.size } });
    if (pane.share !== undefined) s.patchPlacement(id, { share: pane.share });
    if (pane.locked) s.setLock(id, { resize: true });
    s.showNode(id);
  });
  return s;
}

function ReachPane({ node }: { node: Node }) {
  const w = useLayoutContext().placements.get(node.id)?.w;
  const locked = node.lock?.resize === true;
  return (
    <div className="windease-panel">
      <header className="windease-panel__title">
        {String(node.meta?.title ?? node.id)}
        {locked ? ' (locked)' : ''}
      </header>
      <span className="strip-readout" data-width={w === undefined ? undefined : w.toFixed(2)}>
        {w === undefined ? '' : `${Math.round(w)}px`}
      </span>
    </div>
  );
}

const reachChrome: ChromeMap = { panel: ({ node }) => <ReachPane node={node} /> };

function SeamReachRow({ name }: { name: string }) {
  const row = REACH_ROWS[name]!;
  const store = useMemo(() => makeReachStore(row), [row]);
  const [config, setConfig] = useState<ReachConfig>(row.config);
  const [locked, setLocked] = useState(row.panes[2]?.locked === true);
  const scrollRef = useRef<HTMLElement | null>(null);
  const update = (patch: Partial<ReachConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    store.updateContainerConfig(REACH_ZONE, { ...next });
  };
  const select = <K extends keyof ReachConfig>(key: K, values: readonly string[]) => (
    <label>
      {key}{' '}
      <select
        data-testid={key}
        value={String(config[key] ?? 'off')}
        onChange={(e) => {
          const raw = e.target.value;
          update({ [key]: key === 'step' ? (raw === 'off' ? undefined : Number(raw)) : raw });
        }}
      >
        {values.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="strip-controls">
          {select('resizeMode', ['redistribute', 'neighbor'])}
          {select('justify', ['start', 'center', 'end', 'between'])}
          {select('overflowMode', ['squeeze', 'scroll', 'unplaced', 'overlap'])}
          {select('step', ['off', '8', '10'])}
          <label>
            <input
              type="checkbox"
              data-testid="lock-docs"
              checked={locked}
              onChange={(e) => {
                setLocked(e.target.checked);
                store.setLock(asNodeId('reach-docs'), { resize: e.target.checked });
              }}
            />{' '}
            lock docs
          </label>
        </div>
        <section
          ref={scrollRef}
          className="strip-stage strip-reach"
          style={{ width: row.width }}
          data-testid="reach-scroller"
          aria-label="Row of panes"
          tabIndex={config.overflowMode === 'scroll' ? 0 : undefined}
        >
          <Container
            parentId={REACH_ZONE}
            chrome={reachChrome}
            viewport={{ w: row.width, h: 90 }}
            scrollRef={scrollRef}
            className="windease-zone"
            affordances
          />
        </section>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/**
 * Rows of panes with floors, caps, pixel sizes, and shares, under every resize
 * mode, justification, overflow mode, and step. Each seam's limits are where its
 * own drag takes it: Home and End land it on them, and a drag past one stops
 * there. A seam in a scrolling row can have no upper limit; it reports no
 * `aria-valuemax`, and End leaves it in place. A locked pane keeps its width,
 * and the seam that would resize it goes.
 */
export const SeamReach: Story = () => {
  const [name, setName] = useState('mixed');
  return (
    <>
      <div className="strip-controls">
        <label>
          row{' '}
          <select data-testid="row" value={name} onChange={(e) => setName(e.target.value)}>
            {Object.keys(REACH_ROWS).map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
      </div>
      <SeamReachRow key={name} name={name} />
      <p className="strip-hint">
        Focus a seam and press Home or End: it lands on the limit its <code>aria-valuemin</code> or{' '}
        <code>aria-valuemax</code> reports. Drag one past its limit and it stops there. A seam with
        no <code>aria-valuemax</code> can keep growing, so End leaves it in place.
      </p>
    </>
  );
};
