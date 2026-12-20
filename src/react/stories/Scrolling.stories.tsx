export default { title: 'Scrolling' };

import type { Story } from '@ladle/react';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  gridStrategy,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  defaultDragOverlay,
  type EdgeScrollOptions,
  FocusProvider,
  GeometryProvider,
  Panel,
  Provider,
  StrategyRegistryProvider,
  Zone,
} from '../index.js';
import '../styles.css';
import './capabilities.css';

const STRATEGIES = { strip: stripStrategy as never, grid: gridStrategy as never };
const DOCK = asNodeId('dock');
const GRID = asNodeId('grid');
const PANE_IDS = Array.from({ length: 8 }, (_, i) => `pane-${i + 1}`);

const SCROLL_DESKTOP = { desktop: desktopStrategy() as never };
const DESIGNED_DESKTOP = { w: 600, h: 200 };
const ZOOMED_OUT = { x: 0, y: 0, scale: 0.5 };

function ZoomedDesktop({ preset }: { preset: boolean }) {
  const id = asNodeId(preset ? 'preset-desktop' : 'store-desktop');
  const pane = asNodeId(preset ? 'preset-window' : 'store-window');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(550);
  const store = useMemo(() => {
    const next = new Store();
    if (!preset) {
      next.registerNode(createNode({ id, container: { strategyId: 'desktop', config: {} } }));
      next.showNode(id);
      next.registerNode(
        createNode({
          id: pane,
          kind: 'panel',
          parentId: id,
          placement: { x: 550, y: 0, size: { w: 250, h: 100 } },
        }),
      );
      next.showNode(pane);
    }
    return next;
  }, [id, pane, preset]);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={SCROLL_DESKTOP}>
        <h2>{preset ? 'Preset desktop' : 'Store-driven desktop'}</h2>
        <button
          type="button"
          onClick={() => {
            const to = x < 0 ? 550 : -100;
            setX(to);
            if (!preset) store.patchPlacement(pane, { x: to });
          }}
        >
          {x < 0 ? 'Move the window to the far edge' : 'Move the window past the left edge'}
        </button>
        <div ref={scrollRef} data-testid={id} style={{ width: 300, height: 130, overflow: 'auto' }}>
          {preset ? (
            <Zone
              id={id}
              strategyId="desktop"
              viewport={DESIGNED_DESKTOP}
              view={ZOOMED_OUT}
              scrollRef={scrollRef}
            >
              <Panel id={pane} placement={{ x, y: 0, size: { w: 250, h: 100 } }}>
                <div className="cap-pane">Overflow window</div>
              </Panel>
            </Zone>
          ) : (
            <Container
              parentId={id}
              className="windease-zone"
              viewport={DESIGNED_DESKTOP}
              view={ZOOMED_OUT}
              scrollRef={scrollRef}
              chrome={{ panel: () => <div className="cap-pane">Overflow window</div> }}
            />
          )}
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
}

export const ZoomedOutOverflow: Story = () => (
  <>
    <ZoomedDesktop preset={false} />
    <ZoomedDesktop preset />
  </>
);

/** Keep the layout inside the scroller's content width, even with classic scrollbars. */
function useScrollerWidth(ref: RefObject<HTMLDivElement | null>, initial: number) {
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const scroller = ref.current;
    if (!scroller) return;
    const measure = () => {
      if (scroller.clientWidth > 0) setWidth(scroller.clientWidth);
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Eight panes with a 90px floor in a 360px box: the dock has to overflow. */
function makeDock(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: DOCK,
      container: {
        strategyId: 'strip',
        config: { axis: 'y', fill: true, gap: 8, padding: 8, overflowMode: 'scroll' },
      },
    }),
  );
  s.showNode(DOCK);
  for (let i = 1; i <= 8; i++) {
    const nid = asNodeId(`pane-${i}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: nid,
        parentId: DOCK,
        hints: { minSize: { w: 0, h: 90 } },
        meta: { title: `Pane ${i}` },
      }),
    );
    s.showNode(nid);
  }
  return s;
}

function paneChrome(draggable: boolean): ChromeMap {
  return {
    panel: ({ node }) => {
      const body = (
        <>
          <header className="cap-pane__title">
            {String(node.meta?.title ?? node.id)}
            {draggable ? (
              <span className="cap-grip" aria-hidden="true">
                ⋮⋮
              </span>
            ) : null}
          </header>
          <div className="cap-pane__body">{String(node.id)}</div>
        </>
      );
      return draggable ? (
        <DragHandle nodeId={node.id} className="cap-pane cap-pane--drag">
          {body}
        </DragHandle>
      ) : (
        <div className="cap-pane">{body}</div>
      );
    },
  };
}

/** Arrow-key navigation through panes in a scrolling wrapper. */
export const ScrollAwareNavigation: Story = () => {
  const store = useMemo(() => makeDock(), []);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const width = useScrollerWidth(scrollRef, 284);
  const [offset, setOffset] = useState(0);
  const chrome = useMemo(() => paneChrome(false), []);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <FocusProvider>
            <div className="cap-bar">
              <span>scrollTop: {Math.round(offset)}</span>
            </div>
            <div
              className="cap-scroller"
              ref={scrollRef}
              onScroll={(e) => setOffset(e.currentTarget.scrollTop)}
            >
              <Container
                parentId={DOCK}
                chrome={chrome}
                viewport={{ w: width, h: 344 }}
                className="windease-zone"
                scrollRef={scrollRef}
              />
            </div>
            <p className="cap-hint">
              The dock is <code>overflowMode: 'scroll'</code>, so its box is sized to{' '}
              <code>viewport + overflow</code> and the wrapper scrolls it. Scroll down, select a
              pane, then press the up and down arrows to focus its neighbors.
            </p>
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** Named `edgeScroll` ramps. Mounted targets read the current ramp when scrolling. */
const RAMPS: Record<string, EdgeScrollOptions | undefined> = {
  default: undefined,
  eager: { margin: 200, maxRate: 24 },
  off: { maxRate: 0 },
};
const RAMP_NAMES = ['default', 'eager', 'off'] as const;

/** Same dock, drag enabled: the pointer never has to leave the box. */
export const DragToTheEdgeToScroll: Story = () => {
  const store = useMemo(() => makeDock(), []);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const width = useScrollerWidth(scrollRef, 284);
  const chrome = useMemo(() => paneChrome(true), []);
  const [ramp, setRamp] = useState<(typeof RAMP_NAMES)[number]>('default');
  const edgeScroll = RAMPS[ramp];

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <DragProvider dragOverlay={defaultDragOverlay}>
            <div className="cap-bar">
              <code>edgeScroll:</code>
              {RAMP_NAMES.map((name) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="edge-scroll-ramp"
                    checked={ramp === name}
                    data-testid={`ramp-${name}`}
                    onChange={() => setRamp(name)}
                  />{' '}
                  <code>{name}</code>
                </label>
              ))}
            </div>
            <div className="cap-scroller" ref={scrollRef}>
              <Container
                parentId={DOCK}
                chrome={chrome}
                viewport={{ w: width, h: 344 }}
                className="windease-zone"
                scrollRef={scrollRef}
                {...(edgeScroll ? { edgeScroll } : {})}
              />
            </div>
            <p className="cap-hint">
              Pick up a pane by its grip and hold the cursor near the top or bottom edge — the dock
              scrolls, and keeps scrolling while you hold there rather than moving one step per
              pointer event. The same <code>scrollRef</code> drives it; a container without one
              never auto-scrolls.
            </p>
            <p className="cap-hint">
              <code>edgeScroll</code> is the ramp's shape. <code>default</code> passes nothing, so
              the rate climbs from zero 48px out to 16px per sample at the edge and holds there past
              it — overshooting a target does not fight you. <code>eager</code> is{' '}
              <code>{'{ margin: 200, maxRate: 24 }'}</code>: the margin swallows most of the box, so
              a cursor held well short of the edge already scrolls, and faster. <code>off</code> is{' '}
              <code>{'{ maxRate: 0 }'}</code>: hold anywhere inside the box and nothing moves.
            </p>
          </DragProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** The same dock built from presets rather than `<Container>`: a `<Zone>` of
 *  `<Panel>`s inside the consumer's own scrolling wrapper. */
export const PresetDragToTheEdgeToScroll: Story = () => {
  const store = useMemo(() => new Store(), []);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const width = useScrollerWidth(scrollRef, 284);
  const [ramp, setRamp] = useState<(typeof RAMP_NAMES)[number]>('default');
  const edgeScroll = RAMPS[ramp];

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <DragProvider dragOverlay={defaultDragOverlay}>
            <div className="cap-bar">
              <code>edgeScroll:</code>
              {RAMP_NAMES.map((name) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="preset-edge-scroll-ramp"
                    checked={ramp === name}
                    data-testid={`ramp-${name}`}
                    onChange={() => setRamp(name)}
                  />{' '}
                  <code>{name}</code>
                </label>
              ))}
            </div>
            <div className="cap-scroller" ref={scrollRef}>
              <Zone
                id={DOCK}
                strategyId="strip"
                config={{ axis: 'y', fill: true, gap: 8, padding: 8, overflowMode: 'scroll' }}
                viewport={{ w: width, h: 344 }}
                className="windease-zone"
                acceptsDrops
                scrollRef={scrollRef}
                {...(edgeScroll ? { edgeScroll } : {})}
              >
                {PANE_IDS.map((id, i) => (
                  <Panel
                    key={id}
                    id={asNodeId(id)}
                    className="cap-pane cap-pane--drag"
                    hints={{ minSize: { w: 0, h: 90 } }}
                    meta={{ title: `Pane ${i + 1}` }}
                    draggable
                  >
                    <header className="cap-pane__title">
                      Pane {i + 1}
                      <span className="cap-grip" aria-hidden="true">
                        ⋮⋮
                      </span>
                    </header>
                    <div className="cap-pane__body">{id}</div>
                  </Panel>
                ))}
              </Zone>
            </div>
            <p className="cap-hint">
              The same gesture on a preset tree: pick a pane up and hold the cursor near the top or
              bottom edge. <code>scrollRef</code> and <code>edgeScroll</code> are{' '}
              <code>&lt;Zone&gt;</code> props here, so the ramp behaves exactly as it does on a{' '}
              <code>&lt;Container&gt;</code> — and the row opens a gap at the seam the drop would
              land on while it scrolls.
            </p>
          </DragProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const MODES = ['squeeze', 'scroll', 'unplaced'] as const;

function makeGrid(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: GRID,
      container: { strategyId: 'grid', config: { cols: 2, gap: 8, padding: 8 } },
    }),
  );
  s.showNode(GRID);
  for (let i = 1; i <= 8; i++) {
    const nid = asNodeId(`cell-${i}`);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: nid,
        parentId: GRID,
        hints: { minSize: { w: 0, h: 110 } },
        meta: { title: `Cell ${i}` },
      }),
    );
    s.showNode(nid);
  }
  return s;
}

/** A grid derives its cells from the container, so it only overflows once an
 *  item states a floor — which is what makes the three modes differ here. */
export const GridOverflowModes: Story = () => {
  const store = useMemo(() => makeGrid(), []);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const width = useScrollerWidth(scrollRef, 444);
  const [mode, setMode] = useState<(typeof MODES)[number]>('squeeze');
  const chrome = useMemo(() => paneChrome(false), []);

  useEffect(() => {
    store.updateContainerConfig(GRID, { overflowMode: mode });
  }, [store, mode]);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <div className="cap-bar">
            {MODES.map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="grid-overflow"
                  checked={mode === m}
                  data-testid={`mode-${m}`}
                  onChange={() => setMode(m)}
                />{' '}
                <code>{m}</code>
              </label>
            ))}
          </div>
          <div className="cap-scroller cap-scroller--wide" ref={scrollRef}>
            <Container
              parentId={GRID}
              chrome={chrome}
              viewport={{ w: width, h: 284 }}
              className="windease-zone"
              scrollRef={scrollRef}
            />
          </div>
          <p className="cap-hint">
            Eight cells with a 110px floor in a 284px box. <code>squeeze</code> ignores the floors
            and divides the space anyway — four rows of 61px after padding and gaps.{' '}
            <code>scroll</code> holds every cell at 110px and reports the excess, so the box grows
            and the wrapper scrolls. <code>unplaced</code> keeps the rows that fit and sends the
            rest to <code>unplaced</code>, which is why cells disappear rather than shrink.
          </p>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
