import type { Story } from '@ladle/react';
import { type CSSProperties, type ReactNode, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { asNodeId, createNode, type NodeHints, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  Panel,
  Provider,
  StrategyRegistryProvider,
  Zone,
} from '../index.js';
import '../styles.css';
import presetCSS from '../styles.css?inline';

export default { title: 'Zoom frame' };

const stripConfig = { axis: 'x', fill: true, gap: 4 } as const;
const strategies = { strip: stripStrategy };

interface FrameCase {
  id: string;
  label: string;
  /** The scroller's own CSS. */
  parent: CSSProperties;
  /** The zoomed box's CSS, given by class so the library cannot read it off `style`. */
  box: string;
  /** Put a plain block between the scroller and the box, with nothing after the box in it. */
  wrapped?: boolean;
}

const SCROLLER: CSSProperties = { width: 400, height: 300, overflow: 'auto' };

const CASES: FrameCase[] = [
  {
    id: 'inline',
    label: 'inline-block with an inline neighbor',
    parent: SCROLLER,
    box: 'display: inline-block; vertical-align: top; width: 200px !important; height: 120px !important;',
  },
  {
    id: 'inline-baseline',
    label: 'inline-block with a baseline-aligned neighbor',
    parent: SCROLLER,
    box: 'display: inline-block; width: 200px !important; height: 120px !important;',
  },
  { id: 'fill', label: 'no size of its own', parent: SCROLLER, box: '' },
  {
    id: 'wide-percent',
    label: 'width: 150%',
    parent: SCROLLER,
    box: 'width: 150% !important; height: 200px !important;',
  },
  {
    id: 'tall-percent',
    label: 'height: 150%',
    parent: SCROLLER,
    box: 'width: 200px !important; height: 150% !important;',
  },
  {
    id: 'centered',
    label: 'margin-inline: auto',
    parent: SCROLLER,
    box: 'width: 200px !important; height: 200px !important; margin-inline: auto;',
  },
  {
    id: 'fixed',
    label: '1000 × 800',
    parent: SCROLLER,
    box: 'width: 1000px !important; height: 800px !important;',
  },
  {
    id: 'padded',
    label: '1000 × 800, padded scroller',
    parent: { ...SCROLLER, padding: 10 },
    box: 'width: 1000px !important; height: 800px !important;',
  },
  {
    id: 'max-height',
    label: 'scroller with max-height alone',
    parent: { width: 400, maxHeight: 300, overflow: 'auto' },
    box: 'width: 200px !important; height: 800px !important;',
  },
  {
    id: 'flex',
    label: 'shrinking flex item',
    parent: { ...SCROLLER, display: 'flex' },
    box: 'width: 150% !important; height: 200px !important;',
  },
  {
    id: 'grid',
    label: 'grid item',
    parent: { ...SCROLLER, display: 'grid', alignContent: 'start' },
    box: 'width: 150% !important; height: 200px !important;',
  },
  {
    id: 'rtl',
    label: 'right to left',
    parent: { ...SCROLLER, direction: 'rtl' },
    box: 'width: 1000px !important; height: 200px !important;',
  },
  {
    id: 'wrapped',
    label: 'last in a plain wrapper',
    parent: SCROLLER,
    box: 'width: 1000px !important; height: 800px !important;',
    wrapped: true,
  },
  {
    id: 'transition',
    label: 'transition: all',
    parent: SCROLLER,
    box: 'width: 1000px !important; height: 800px !important; transition: all 100ms;',
  },
];

const caseNode = (id: string) => asNodeId(`zoom-${id}`);

const FLOW: NodeHints = { render: 'flow' };

function makeStore(roots: boolean, flow: boolean): Store {
  const store = new Store();
  const add = (input: Parameters<typeof createNode>[0]) => {
    const node = createNode(input);
    store.registerNode(node);
    store.showNode(node.id);
  };
  for (const { id } of [...CASES, { id: 'shadow' }]) {
    if (!roots) continue;
    add({
      id: caseNode(id),
      kind: 'zone',
      container: { strategyId: 'strip', config: stripConfig },
      hints: flow ? FLOW : undefined,
    });
    for (const pane of ['a', 'b']) {
      add({ id: asNodeId(`zoom-${id}-${pane}`), kind: 'panel', parentId: caseNode(id) });
    }
  }
  return store;
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div
      data-node={node.id}
      style={{ height: '100%', background: '#2d4a6b', boxShadow: '0 0 12px 4px #0008' }}
    />
  ),
};

/** CSS sizes a flow pane by what is in it. */
const flowChrome: ChromeMap = {
  panel: () => <div style={{ width: 80, height: '100%', background: '#2d4a6b' }} />,
};

function Scroller({
  frameCase,
  scale,
  preset,
  flow,
}: {
  frameCase: FrameCase;
  scale: number;
  preset: boolean;
  flow: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const { id, parent, box } = frameCase;
  const shared = {
    scrollRef: scroller,
    view: { x: 0, y: 0, scale },
    className: `zoom-case-${id}`,
    // The panes stretch to the box's height only as flex items.
    style: flow ? { display: id === 'inline' ? 'inline-flex' : 'flex', gap: stripConfig.gap } : {},
  };
  const pane = flow ? { flex: 1, minHeight: 200 } : {};
  const zoomed = preset ? (
    <Zone
      id={caseNode(id)}
      strategyId="strip"
      config={stripConfig}
      hints={flow ? FLOW : {}}
      {...shared}
    >
      <Panel id={asNodeId(`zoom-${id}-a`)} style={pane}>
        a
      </Panel>
      <Panel id={asNodeId(`zoom-${id}-b`)} style={pane}>
        b
      </Panel>
    </Zone>
  ) : (
    <Container parentId={caseNode(id)} chrome={flow ? flowChrome : chrome} {...shared} />
  );
  return (
    <figure style={{ margin: 0 }}>
      <figcaption>{frameCase.label}</figcaption>
      <style>{`.zoom-case-${id} { ${box} box-sizing: border-box; background: #7aa2d2; }`}</style>
      <div ref={scroller} data-zoom-case={id} style={{ ...parent, outline: '1px solid #8888' }}>
        {frameCase.wrapped ? <div>{zoomed}</div> : zoomed}
        <div
          data-zoom-next
          style={{
            width: 10,
            height: 10,
            flex: 'none',
            background: 'tomato',
            ...(id === 'inline' ? { display: 'inline-block', verticalAlign: 'top' } : {}),
            ...(id === 'inline-baseline' ? { display: 'inline-block' } : {}),
          }}
        />
        {id === 'inline-baseline' && (
          <>
            <br />
            <span data-zoom-line>Next line</span>
          </>
        )}
      </div>
    </figure>
  );
}

function ShadowHost({ children }: { children: ReactNode }) {
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  return (
    <div
      data-zoom-shadow
      ref={(el) => {
        if (el && !root) setRoot(el.shadowRoot ?? el.attachShadow({ mode: 'open' }));
      }}
    >
      {root &&
        createPortal(
          <>
            <style>{presetCSS}</style>
            {children}
          </>,
          root,
        )}
    </div>
  );
}

const SHADOWED: FrameCase = {
  id: 'shadow',
  label: 'in a shadow root, width: 150%',
  parent: SCROLLER,
  box: 'width: 150% !important; height: 200px !important;',
};

/** Zoom a box inside a scroller. Its CSS size and its top-left corner hold; only what is drawn shrinks. */
export const InScrollers: Story<{ preset: boolean; flow: boolean; outerPercent: number }> = ({
  preset,
  flow,
  outerPercent,
}) => {
  const store = useMemo(() => makeStore(!preset, flow), [preset, flow]);
  const [scale, setScale] = useState(1);
  return (
    <Provider key={`${preset}-${flow}`} store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <label>
          zoom{' '}
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.25}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
          />{' '}
          {scale}
        </label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 400px)',
            gap: 16,
            transform: `scale(${outerPercent / 100})`,
            transformOrigin: '0 0',
          }}
        >
          {CASES.map((frameCase) => (
            <Scroller key={frameCase.id} {...{ frameCase, scale, preset, flow }} />
          ))}
          <ShadowHost>
            <Scroller frameCase={SHADOWED} {...{ scale, preset, flow }} />
          </ShadowHost>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
// A percentage, since Ladle reads a number in the URL as an integer.
InScrollers.args = { preset: false, flow: false, outerPercent: 100 };
