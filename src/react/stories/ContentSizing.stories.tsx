export default { title: 'Content sizing' };

import type { Story } from '@ladle/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  ContainerHost,
  createNode,
  type Node,
  type NodeId,
  Store,
  shelfStrategy,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  Panel,
  Provider,
  StrategyRegistryProvider,
  useNode,
  useStore,
  Zone,
} from '../index.js';
import '../styles.css';
import './content-sizing.css';

const STRATEGIES = { strip: stripStrategy as never };
const DOCK = asNodeId('dock');
const ROWS: Record<string, number> = { 'palette-1': 2, 'palette-2': 3, 'palette-3': 1 };

function makeDock(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'y', gap: 6, padding: 6, overflowMode: 'scroll' },
      },
      id: DOCK,
    }),
  );
  s.showNode(DOCK);
  for (const [id, _] of Object.entries(ROWS)) {
    const nid = asNodeId(id);
    s.registerNode(
      createNode({
        kind: 'palette',
        focus: true,
        id: nid,
        parentId: DOCK,
        hints: { sizing: { h: 'content' }, minSize: { w: 0, h: 40 } },
        meta: { title: id.replace('palette-', 'Palette ') },
      }),
    );
    s.showNode(nid);
  }
  return s;
}

/** Rows are the content: adding one must grow the pane with no size written. */
function Rows({ id, extra }: { id: string; extra: number }) {
  const count = (ROWS[id] ?? 1) + (id === 'palette-1' ? extra : 0);
  return (
    <div data-rows={id}>
      {Array.from({ length: count }, (_, i) => `${id}-row-${i + 1}`).map((key, i) => (
        <div className="cs-row" key={key}>
          row {i + 1}
        </div>
      ))}
    </div>
  );
}

function placementSize(node: Node | undefined): { w?: number; h?: number } | undefined {
  return node?.membership?.placement.size as { w?: number; h?: number } | undefined;
}

function ReleaseSize({ id, testId }: { id: NodeId; testId: string }) {
  const store = useStore();
  const node = useNode(id);
  return (
    <button
      type="button"
      data-testid={testId}
      // Not `disabled`: releasing would drop keyboard focus from the button.
      aria-disabled={placementSize(node)?.h === undefined}
      onClick={() => {
        const size = placementSize(store.truth.getNode(id));
        if (size?.h === undefined) return;
        store.patchPlacement(id, { size: size.w === undefined ? undefined : { w: size.w } });
      }}
    >
      release {String(node?.meta?.title ?? id)} back to its contents
    </button>
  );
}

export const ContentSizedDock: Story = () => {
  const store = useMemo(() => makeDock(), []);
  const [extra, setExtra] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const chrome: ChromeMap = {
    palette: ({ node }) => (
      <div className="cs-palette">
        <header className="cs-palette__title">{String(node.meta?.title ?? node.id)}</header>
        <Rows id={String(node.id)} extra={extra} />
      </div>
    ),
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <button type="button" data-testid="add-row" onClick={() => setExtra((n) => n + 1)}>
          add a row to Palette 1
        </button>
        <ReleaseSize id={asNodeId('palette-1')} testId="release-size" />
        <ReleaseSize id={asNodeId('palette-2')} testId="release-size-2" />
        <div ref={scrollRef} className="cs-dock-frame" data-testid="dock-scroll">
          <Container
            parentId={DOCK}
            chrome={chrome}
            scrollRef={scrollRef}
            affordances
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

export const GridStyledPanel: Story = () => {
  const store = useMemo(() => new Store(), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Zone
          id={DOCK}
          strategyId="strip"
          config={{ axis: 'y', defaultItemSize: 100 }}
          viewport={{ w: 200, h: 200 }}
          settleMs={0}
        >
          <Panel
            id={asNodeId('grid-palette')}
            hints={{ sizing: { h: 'content' } }}
            style={{ display: 'grid', border: 0 }}
          >
            <div style={{ height: 24 }}>Grid panel content</div>
          </Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};

export const ContentSizedFlowZone: Story = () => (
  <Provider>
    <StrategyRegistryProvider strategies={STRATEGIES}>
      <Zone strategyId="strip" config={{ axis: 'y' }} viewport={{ w: 240, h: 180 }} settleMs={0}>
        <Zone
          id={asNodeId('flow-palette')}
          hints={{ render: 'flow', sizing: { h: 'content' } }}
          style={{ display: 'flex', gap: 8 }}
        >
          <Panel id={asNodeId('swatch-a')} style={{ width: 80, height: 32 }}>
            Left swatch
          </Panel>
          <Panel id={asNodeId('swatch-b')} style={{ width: 80, height: 32 }}>
            Right swatch
          </Panel>
        </Zone>
      </Zone>
    </StrategyRegistryProvider>
  </Provider>
);

export const ContentSizedFlowAxes: Story = () => (
  <Provider>
    <StrategyRegistryProvider strategies={STRATEGIES}>
      <Zone strategyId="strip" config={{ axis: 'x' }} viewport={{ w: 320, h: 300 }} settleMs={0}>
        <Zone
          hints={{ render: 'flow', sizing: { w: 'content' } }}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          data-testid="width-only-flex"
        >
          <Panel style={{ width: 80, height: 20 }} data-testid="flex-first" />
          <Panel style={{ width: 80, height: 20 }} data-testid="flex-last" />
        </Zone>
        <Zone
          hints={{ render: 'flow', sizing: { w: 'content' } }}
          style={{ display: 'grid', gridTemplateRows: '1fr 1fr' }}
          data-testid="width-only-grid"
        >
          <Panel style={{ width: 80, height: 20 }} data-testid="grid-first" />
          <Panel style={{ width: 80, height: 20 }} data-testid="grid-last" />
        </Zone>
      </Zone>
      <Zone
        strategyId="strip"
        config={{ axis: 'y' }}
        viewport={{ w: 240, h: 180 }}
        style={{ marginTop: 320 }}
        settleMs={0}
      >
        <Zone
          hints={{ render: 'flow', sizing: { h: 'content' } }}
          style={{ display: 'block' }}
          data-testid="block-flow"
        >
          <div style={{ marginTop: 18, height: 24 }}>Block with a top margin</div>
          <div
            data-testid="fixed-toast"
            style={{ position: 'fixed', right: 16, bottom: 16, width: 120, height: 24 }}
          >
            Fixed toast
          </div>
        </Zone>
      </Zone>
    </StrategyRegistryProvider>
  </Provider>
);

const NOTE_ROW = asNodeId('note-row');
const NOTE = asNodeId('note');
const NOTE_CAP = { w: 140, h: 1000 };
const NOTE_TEXT: Record<string, string> = {
  note: 'A note sized by its text, which wraps when capped.',
  'note-rest': 'The rest of the row.',
};

function makeNoteRow(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', gap: 6, fill: true } },
      id: NOTE_ROW,
    }),
  );
  s.showNode(NOTE_ROW);
  s.registerNode(
    createNode({
      kind: 'note',
      id: NOTE,
      parentId: NOTE_ROW,
      hints: { sizing: { w: 'content' }, maxSize: NOTE_CAP },
    }),
  );
  s.registerNode(createNode({ kind: 'note', id: asNodeId('note-rest'), parentId: NOTE_ROW }));
  s.showNode(NOTE);
  s.showNode(asNodeId('note-rest'));
  return s;
}

/** A pane sized by its text's width, under a width cap: capped, the text wraps
 *  at the cap; lifted, the pane grows back to the unwrapped line. */
export const CappedContentWidth: Story = () => {
  const store = useMemo(() => makeNoteRow(), []);
  const [capped, setCapped] = useState(true);
  const chrome: ChromeMap = {
    note: ({ node }) => <p className="cs-note">{NOTE_TEXT[String(node.id)]}</p>,
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <button
          type="button"
          data-testid="toggle-cap"
          onClick={() => {
            store.setHints(NOTE, { maxSize: capped ? undefined : NOTE_CAP });
            setCapped(!capped);
          }}
        >
          {capped ? 'lift the note’s 140px width cap' : 'cap the note at 140px'}
        </button>
        <div className="cs-note-frame">
          <Container parentId={NOTE_ROW} chrome={chrome} className="windease-zone" />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const FILL_ROW = asNodeId('fill-row');
const FILL_ZONE = asNodeId('fill-zone');

function addFillPane(store: Store, parentId: NodeId): NodeId {
  const id = asNodeId(`${parentId}-pane`);
  const hints = { sizing: { w: 'content' as const } };
  store.registerNode(createNode({ kind: 'fill', id, parentId, hints }));
  store.showNode(id);
  return id;
}

/** Panes sized by width alone, drawn by a `<Container>`'s chrome, a `<Panel>`, and a Zone's
 *  `renderImperative`. Each keeps the row's height, so a child at `height: 100%` fills it. */
export const WidthOnlyFill: Story = () => {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({ id: FILL_ROW, container: { strategyId: 'strip', config: { axis: 'x' } } }),
    );
    s.showNode(FILL_ROW);
    addFillPane(s, FILL_ROW);
    return s;
  }, []);
  useEffect(() => {
    const id = addFillPane(store, FILL_ZONE);
    return () => {
      // Zone teardown removes its children before passive effects clean up.
      // Effect replay can clean up while the Zone is still mounted.
      if (store.truth.getNode(id)) store.unregisterNode(id);
    };
  }, [store]);
  const fill = (id: string) => (
    <div data-testid={id} className="cs-fill">
      fills the row
    </div>
  );
  const viewport = { w: 320, h: 120 };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={FILL_ROW}
          viewport={viewport}
          chrome={{ fill: () => fill('fill-chrome') }}
        />
        <Zone
          id={FILL_ZONE}
          strategyId="strip"
          config={{ axis: 'x' }}
          viewport={viewport}
          renderImperative={() => fill('fill-imperative')}
        >
          <Panel hints={{ sizing: { w: 'content' } }}>{fill('fill-panel')}</Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const HAND = asNodeId('hand');

/** A 400px card the shelf withholds until there is room. While withheld it is measured out of
 *  sight: it adds nothing to scroll to, and its pinned badge is gone with it. */
export const WithheldCard: Story = () => {
  const [wide, setWide] = useState(false);
  const [rtl, setRtl] = useState(false);
  const viewport = { w: wide ? 500 : 300, h: 200 };
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        id: HAND,
        container: { strategyId: 'shelf', config: { overflowMode: 'unplaced' } },
      }),
    );
    s.showNode(HAND);
    for (const [name, w] of [
      ['small', 80],
      ['large', 400],
    ] as const) {
      const id = asNodeId(`hand-${name}`);
      const hints = { preferredSize: { w, h: 60 }, sizing: { h: 'content' as const } };
      s.registerNode(createNode({ kind: name, id, parentId: HAND, hints }));
      s.showNode(id);
    }
    return s;
  }, []);
  const large = (id: string) => (
    <div className="cs-card" data-testid={id}>
      <div className="cs-badge" data-testid={`${id}-badge`}>
        pinned
      </div>
    </div>
  );
  const scroller = { ...viewport, width: viewport.w, height: viewport.h, overflow: 'auto' };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ shelf: shelfStrategy as never }}>
        <button type="button" data-testid="toggle-wide" onClick={() => setWide(!wide)}>
          {wide ? 'narrow' : 'widen'}
        </button>
        <button type="button" data-testid="toggle-rtl" onClick={() => setRtl(!rtl)}>
          {rtl ? 'left to right' : 'right to left'}
        </button>
        <div dir={rtl ? 'rtl' : 'ltr'}>
          <Container
            parentId={HAND}
            viewport={viewport}
            style={scroller}
            className="cs-hand-container"
            chrome={{
              small: () => <div className="cs-card">small</div>,
              large: () => large('withheld-chrome'),
            }}
          />
          <Zone
            strategyId="shelf"
            config={{ overflowMode: 'unplaced' }}
            viewport={viewport}
            style={scroller}
            className="cs-hand-zone"
          >
            <Panel hints={{ preferredSize: { w: 80, h: 60 } }}>small</Panel>
            <Panel hints={{ preferredSize: { w: 400, h: 60 }, sizing: { h: 'content' } }}>
              {large('withheld-panel')}
            </Panel>
          </Zone>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** A bordered panel the shelf turns to fit. Its text wraps at the panel's upright width less its
 *  border and padding, so measuring it again asks for the same size. */
export const TurnedPanel: Story = () => {
  const [thick, setThick] = useState(false);
  return (
    <Provider>
      <StrategyRegistryProvider strategies={{ shelf: shelfStrategy as never }}>
        <button type="button" data-testid="toggle-border" onClick={() => setThick(!thick)}>
          {thick ? 'thin border' : 'thick border'}
        </button>
        <Zone
          strategyId="shelf"
          config={{ rotate: true }}
          viewport={{ w: 120, h: 300 }}
          style={{ height: 300 }}
          settleMs={0}
        >
          <Panel
            id={asNodeId('turned')}
            hints={{ preferredSize: { w: 200, h: 40 }, sizing: { h: 'content' } }}
            className={thick ? 'cs-turned cs-turned--thick' : 'cs-turned'}
          >
            <div style={{ height: 36 }}>turned</div>
          </Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** Text measures unwrapped while a turned shelf card wraps in its upright box. */
export const TurnedContent: Story = () => {
  const [wide, setWide] = useState(false);
  return (
    <Provider>
      <StrategyRegistryProvider strategies={{ shelf: shelfStrategy as never }}>
        <button type="button" onClick={() => setWide(!wide)}>
          Toggle shelf width
        </button>
        <Zone
          strategyId="shelf"
          config={{ rotate: true }}
          viewport={{ w: wide ? 240 : 100, h: 350 }}
          settleMs={0}
        >
          {([true, false] as const).map((both) => (
            <Panel
              key={String(both)}
              id={asNodeId(both ? 'turned-both' : 'turned-width')}
              hints={{
                preferredSize: { w: 182, h: 32 },
                sizing: { w: 'content', ...(both ? { h: 'content' } : {}) },
              }}
            >
              <p style={{ margin: 0, lineHeight: '24px' }}>
                <span style={{ display: 'inline-block', width: 90 }}>Text in a</span>
                <span style={{ display: 'inline-block', width: 90 }}>turned pane</span>
              </p>
            </Panel>
          ))}
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** A placed pane that fills its slot while the shelf follows its intrinsic height. */
export const WidthOnlyShelf: Story = () => {
  const [tall, setTall] = useState(false);
  return (
    <Provider>
      <StrategyRegistryProvider strategies={{ shelf: shelfStrategy as never }}>
        <button type="button" onClick={() => setTall(!tall)}>
          Toggle card height
        </button>
        <Zone strategyId="shelf" viewport={{ w: 240, h: 300 }} settleMs={0}>
          <Panel
            id={asNodeId('width-only-card')}
            hints={{ preferredSize: { w: 120, h: 60 }, sizing: { w: 'content' } }}
          >
            <div style={{ width: 120, height: tall ? 100 : 80 }} />
          </Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const intrinsicChanges = ['attribute', 'detached', 'query', 'shadow', 'transition'] as const;
type IntrinsicChange = (typeof intrinsicChanges)[number];

function IntrinsicWidthCase({ change }: { change: IntrinsicChange }) {
  const parent = useRef<HTMLDivElement>(null);
  const sibling = useRef<HTMLDivElement>(null);
  const text = useRef<Text | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const slot = parent.current!;
    const host = new ContainerHost(new Store(), asNodeId('parent'), new Map());
    const id = asNodeId('measured');
    const measure = document.createElement('div');
    measure.className = 'intrinsic-test-measure';
    measure.addEventListener('transitionrun', () =>
      measure.setAttribute('data-transition-ran', ''),
    );
    const line = document.createTextNode('short');
    text.current = line;
    if (change === 'shadow') measure.attachShadow({ mode: 'open' }).append(line);
    else measure.append(line);
    if (change !== 'detached') slot.append(measure);
    host.layout();
    host.subscribe(() => {
      host.layout();
      setWidth(host.naturalSize(id)?.w ?? 0);
    });
    host.observeNatural(id, measure, undefined, { width: 'max-content' });
    if (change === 'detached') slot.append(measure);
    return () => {
      host.destroy();
      measure.remove();
    };
  }, [change]);
  const widen = () => {
    if (change === 'query') sibling.current!.style.width = '0px';
    else if (change === 'shadow') text.current!.data = 'much longer text';
    else if (change === 'detached') parent.current!.classList.add('intrinsic-test-wide');
    else parent.current!.setAttribute('data-wide', '');
  };
  return (
    <section data-intrinsic={change}>
      <div style={{ display: 'flex', width: 300 }}>
        <div ref={parent} style={{ containerType: 'inline-size', flex: 1 }} />
        <div ref={sibling} style={{ flex: 'none', width: 100 }} />
      </div>
      <output>{width}</output>
      <button type="button" onClick={widen}>
        Widen text
      </button>
    </section>
  );
}

export const IntrinsicWidthObservation: Story = () => {
  const selected = new URLSearchParams(window.location.search).get('change');
  const change = intrinsicChanges.find((value) => value === selected) ?? 'attribute';
  return (
    <>
      <style>{`
      .intrinsic-test-measure { width: 50px; height: 20px; white-space: nowrap; font: 12px monospace }
      [data-intrinsic='transition'] .intrinsic-test-measure { interpolate-size: allow-keywords; transition: width 10s }
      [data-wide] .intrinsic-test-measure, .intrinsic-test-wide .intrinsic-test-measure { letter-spacing: 8px }
      @container (min-width: 250px) { .intrinsic-test-measure { letter-spacing: 8px } }
    `}</style>
      <IntrinsicWidthCase change={change} />
    </>
  );
};

export const ScrollbarMeasurement: Story = () => {
  const shell = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [sample, setSample] = useState({ w: 0, h: 0 });
  const query = new URLSearchParams(window.location.search);
  const maxContent = query.get('probe') === 'intrinsic';
  const boxSizing = query.get('box') === 'content-box' ? 'content-box' : 'border-box';
  useEffect(() => {
    const host = new ContainerHost(new Store(), asNodeId('zone'), new Map());
    const id = asNodeId('measure');
    host.layout();
    host.subscribe(() => {
      host.layout();
      const size = host.naturalSize(id);
      if (size) setSample(size);
    });
    host.observeNatural(
      id,
      box.current!,
      shell.current!,
      maxContent ? { width: 'max-content' } : undefined,
    );
    return () => host.destroy();
  }, [maxContent]);
  return (
    <>
      {/* A styled scrollbar takes layout space even where the platform draws overlay scrollbars. */}
      <style>{'.scroll-measure::-webkit-scrollbar { width: 15px }'}</style>
      <div ref={shell}>
        <div
          ref={box}
          className="scroll-measure"
          data-testid="scroll-measure"
          data-probe={maxContent ? 'max-content' : 'content-box'}
          style={{
            boxSizing,
            width: 180,
            height: 30,
            border: '2px solid',
            padding: 5,
            overflowX: 'hidden',
            overflowY: 'scroll',
            scrollbarGutter: 'stable',
          }}
        >
          <div style={{ width: 123, height: 80 }} />
        </div>
      </div>
      <output data-testid="reported-width">{sample.w}</output>
      <output data-testid="reported-height">{sample.h}</output>
      <button
        type="button"
        onClick={() => {
          shell.current!.style.paddingTop = '8px';
        }}
      >
        Pad shell
      </button>
    </>
  );
};

export const InlineTextMeasurement: Story = () => {
  const text = useRef<HTMLSpanElement>(null);
  const [sample, setSample] = useState({ w: 0, h: 0 });
  const [narrow, setNarrow] = useState(false);
  const [long, setLong] = useState(false);
  const [block, setBlock] = useState(false);
  const intrinsic = new URLSearchParams(window.location.search).has('intrinsic');
  useEffect(() => {
    const host = new ContainerHost(new Store(), asNodeId('zone'), new Map());
    const id = asNodeId('text');
    host.layout();
    host.subscribe(() => {
      host.layout();
      const size = host.naturalSize(id);
      if (size) setSample(size);
    });
    host.observeNatural(
      id,
      text.current!,
      undefined,
      intrinsic ? { width: 'max-content' } : undefined,
    );
    return () => host.destroy();
  }, [intrinsic]);
  return (
    <section>
      <div
        style={{
          width: narrow ? 80 : 240,
          font: '16px/20px monospace',
          transform: 'scale(0.5)',
          transformOrigin: 'top left',
        }}
      >
        <span ref={text} style={{ display: block ? 'block' : 'inline' }}>
          {long ? 'One two three four five six seven eight' : 'One two three four'}
        </span>
      </div>
      <output data-testid="inline-width">{sample.w}</output>
      <output data-testid="inline-height">{sample.h}</output>
      <button type="button" onClick={() => setNarrow(!narrow)}>
        Toggle available width
      </button>
      <button type="button" onClick={() => setLong(!long)}>
        Toggle text length
      </button>
      <button type="button" onClick={() => setBlock(!block)}>
        Toggle display
      </button>
    </section>
  );
};
