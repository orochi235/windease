export default { title: 'Grid' };

import type { Story } from '@ladle/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { elementFrame } from '../../element-frame.js';
import type { LayoutItem, NodeId } from '../../index.js';
import { asNodeId, createNode, gridStrategy, gridTiling, Store } from '../../index.js';
import { gridGeometry } from '../../layout/grid/geometry.js';
import { layoutRow, UNHOSTED } from '../../layout-node-adapter.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useNode,
} from '../index.js';
import './windease.css';
import './grid-cells.css';

const STRATEGIES = {
  grid: gridStrategy as never,
};

const ZONE_ID = asNodeId('grid');

interface Args {
  cols: number;
  gap: number;
  padding: number;
  panelCount: number;
}

export const Grid: Story<Args> = ({ cols, gap, padding, panelCount }) => {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols, gap, padding } },
        id: ZONE_ID,
      }),
    );
    for (let i = 0; i < panelCount; i++) {
      const id = asNodeId(`panel-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: ZONE_ID,
          meta: { title: `Window ${id}` },
        }),
      );
      s.showNode(id);
    }
    return s;
  }, [cols, gap, padding, panelCount]);

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => (
        <div className="windease-panel">
          <header className="windease-panel__title">
            {String(node.meta?.title ?? `Window ${node.id}`)}
          </header>
        </div>
      ),
    }),
    [],
  );

  return (
    <Provider key={`${cols}:${gap}:${padding}:${panelCount}`} store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 480, height: 360 }}>
          <Container parentId={ZONE_ID} chrome={chrome} className="windease-zone" />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

Grid.args = {
  cols: 2,
  gap: 8,
  padding: 8,
  panelCount: 4,
};

Grid.argTypes = {
  cols: { control: { type: 'range', min: 1, max: 6, step: 1 } },
  gap: { control: { type: 'range', min: 0, max: 32, step: 1 } },
  padding: { control: { type: 'range', min: 0, max: 32, step: 1 } },
  panelCount: { control: { type: 'range', min: 1, max: 12, step: 1 } },
};

/** Auto-balanced tiling with draggable seams: drag a cell edge, or Tab to a
 *  seam and press an arrow. Extents move a whole cell at a time. */
export const ResizableGrid: Story = () => {
  const store = useMemo(() => {
    const s = new Store();
    const zone = asNodeId('grid-resizable');
    s.registerNode(
      createNode({
        kind: 'zone',
        container: {
          strategyId: 'grid',
          config: { resizable: true, gap: 8, padding: 8 },
        },
        id: zone,
      }),
    );
    for (let i = 0; i < 6; i++) {
      const id = asNodeId(`tile-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: zone,
          meta: { title: `Tile ${i + 1}` },
        }),
      );
      s.showNode(id);
    }
    return s;
  }, []);

  const chrome: ChromeMap = {
    panel: ({ node }) => (
      <div className="windease-panel">
        <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
      </div>
    ),
  };

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 560, height: 400 }}>
          <Container
            parentId={asNodeId('grid-resizable')}
            chrome={chrome}
            viewport={{ w: 560, h: 400 }}
            className="windease-zone"
            affordances
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** The grid sizes itself: `gridTiling` reports the rows the config produces
 *  for this many tiles, and the zone is that many row-heights tall. Drag the
 *  count and the width — the zone grows and shrinks by whole rows, and the
 *  caption is the same tiling the cells were placed into. */
export const ContentSizedGrid: Story<{ tileCount: number; width: number }> = ({
  tileCount,
  width,
}) => {
  const GAP = 8;
  const PADDING = 8;
  const ROW_HEIGHT = 96;
  const zone = asNodeId('grid-content-sized');
  const maxCols = Math.max(1, Math.floor(width / 180));
  const config = useMemo(() => ({ maxCols, gap: GAP, padding: PADDING }), [maxCols]);

  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config }, id: zone }),
    );
    for (let i = 0; i < tileCount; i++) {
      const id = asNodeId(`card-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: zone,
          meta: { title: `Card ${i + 1}` },
        }),
      );
      s.showNode(id);
    }
    return s;
  }, [config, tileCount, zone]);

  // The whole point: no layout pass, no probe height, no measuring back.
  const items: LayoutItem[] = useMemo(
    () => Array.from({ length: tileCount }, (_, i) => ({ id: `card-${i + 1}` })),
    [tileCount],
  );
  const { cols, rows } = gridTiling(items, config);
  const height = rows === 0 ? 0 : rows * ROW_HEIGHT + GAP * (rows - 1) + PADDING * 2;

  const chrome: ChromeMap = {
    panel: ({ node }) => (
      <div className="windease-panel">
        <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
      </div>
    ),
  };

  return (
    <Provider key={`${maxCols}:${tileCount}`} store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <p data-testid="tiling">
          {cols} x {rows} — zone {height}px tall
        </p>
        <div data-testid="content-sized-zone" style={{ width, height }}>
          <Container
            parentId={zone}
            chrome={chrome}
            viewport={{ w: width, h: height }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

ContentSizedGrid.args = {
  tileCount: 5,
  width: 560,
};

ContentSizedGrid.argTypes = {
  tileCount: { control: { type: 'range', min: 0, max: 16, step: 1 } },
  width: { control: { type: 'range', min: 200, max: 900, step: 20 } },
};

/** Periods 1–3: [symbol, group column, period row], zero-based. */
const ELEMENTS: readonly [string, number, number][] = [
  ['H', 0, 0],
  ['He', 17, 0],
  ['Li', 0, 1],
  ['Be', 1, 1],
  ['B', 12, 1],
  ['C', 13, 1],
  ['N', 14, 1],
  ['O', 15, 1],
  ['F', 16, 1],
  ['Ne', 17, 1],
  ['Na', 0, 2],
  ['Mg', 1, 2],
  ['Al', 12, 2],
  ['Si', 13, 2],
  ['P', 14, 2],
  ['S', 15, 2],
  ['Cl', 16, 2],
  ['Ar', 17, 2],
];

const TABLE = asNodeId('periodic-table');
const TABLE_VIEWPORT = { w: 760, h: 150 };
const TABLE_CONFIG = { cols: 18, maxRows: 3, fill: false, gap: 4, padding: 8 };
const DEFAULT_CELL = { target: asNodeId('ne'), col: '17', row: '1' };

function periodicStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'grid', config: TABLE_CONFIG },
      id: TABLE,
    }),
  );
  ELEMENTS.forEach(([symbol, col, row], i) => {
    const id = asNodeId(symbol.toLowerCase());
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: TABLE,
        meta: { title: symbol, number: i + 1 },
      }),
    );
    s.patchPlacement(id, { cell: { col, row } });
    s.showNode(id);
  });
  return s;
}

interface CellRequest {
  target: NodeId;
  col: number;
  row: number;
}

/** The element other than `target` drawn in the requested cell. */
function occupantAt(store: Store, { target, col, row }: CellRequest): NodeId | undefined {
  const { items } = layoutRow(store.published, TABLE, UNHOSTED);
  const { cells } = gridGeometry(items, TABLE_VIEWPORT, TABLE_CONFIG);
  for (const [id, cell] of cells) {
    if (id !== target && cell.col === col && cell.row === row) return asNodeId(id);
  }
  return undefined;
}

const isFlowing = (store: Store, id: NodeId) => !store.getPlacement(id).cell;

const elementChrome: ChromeMap = {
  panel: ({ node }) => (
    <DragHandle nodeId={node.id} className="gc-element">
      <span className="gc-element__number">{String(node.meta?.number ?? '')}</span>
      <span className="gc-element__symbol">{String(node.meta?.title ?? node.id)}</span>
    </DragHandle>
  ),
};

/** Every element holds `placement.cell` at its group and period, so the gaps
 *  in periods 1–3 stay open. A form submission into a held or out-of-range
 *  cell sends the requested element to the unplaced list. If the slot belongs
 *  to a flowing element, the form rejects the request without reserving it.
 *  An ordinary drag clears the cell and places the element in flow,
 *  unless "Drop onto a cell" is checked, which sets `drop.cell` and lands it
 *  in the empty cell under the pointer. */
export const PeriodicTable: Story = () => {
  const [generation, setGeneration] = useState(0);
  const store = useMemo(() => {
    void generation;
    return periodicStore();
  }, [generation]);
  const [target, setTarget] = useState(DEFAULT_CELL.target);
  const [colSelection, setCol] = useState(DEFAULT_CELL.col);
  const [rowSelection, setRow] = useState(DEFAULT_CELL.row);
  const [cellDrop, setCellDrop] = useState(false);
  const [refused, setRefused] = useState<CellRequest | null>(null);
  const table = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!refused) return;
    return store.subscribe(() => {
      const occupant = occupantAt(store, refused);
      if (!occupant || !isFlowing(store, occupant)) setRefused(null);
    });
  }, [store, refused]);

  return (
    <Provider key={generation} store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <form
            className="gc-controls"
            onChange={(e) => {
              if (!(e.target instanceof HTMLElement) || !e.target.closest('[data-cell-request]'))
                return;
              setRefused(null);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (colSelection === '' || rowSelection === '') return;
              const col = Number(colSelection);
              const row = Number(rowSelection);
              const request = { target, col, row };
              const occupant = occupantAt(store, request);
              if (occupant && isFlowing(store, occupant)) {
                setRefused(request);
                return;
              }
              setRefused(null);
              store.transact(() => {
                if (occupant) {
                  store.reorderInParent(target, store.getChildren(TABLE).length - 1);
                }
                store.patchPlacement(target, { cell: { col, row } });
              }, 'place element');
            }}
          >
            <label>
              Element{' '}
              <select
                data-testid="cell-target"
                data-cell-request
                value={target}
                onChange={(e) => setTarget(asNodeId(e.target.value))}
              >
                {ELEMENTS.map(([symbol]) => (
                  <option key={symbol} value={symbol.toLowerCase()}>
                    {symbol}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Column{' '}
              <input
                data-testid="cell-col"
                data-cell-request
                type="number"
                min={0}
                required
                value={colSelection}
                onChange={(e) => setCol(e.target.value)}
              />
            </label>
            <label>
              Row{' '}
              <input
                data-testid="cell-row"
                data-cell-request
                type="number"
                min={0}
                required
                value={rowSelection}
                onChange={(e) => setRow(e.target.value)}
              />
            </label>
            <button type="submit">Place</button>
            <button
              type="button"
              onClick={() => {
                setTarget(DEFAULT_CELL.target);
                setCol(DEFAULT_CELL.col);
                setRow(DEFAULT_CELL.row);
                setCellDrop(false);
                setRefused(null);
                setGeneration((g) => g + 1);
              }}
            >
              Reset
            </button>
            <label>
              <input
                type="checkbox"
                data-testid="cell-drop"
                checked={cellDrop}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  store.updateContainerConfig(TABLE, {
                    drop: checked ? { cell: true } : undefined,
                  });
                  setCellDrop(checked);
                }}
              />{' '}
              Drop onto a cell
            </label>
          </form>
          {refused && (
            <p role="status">That cell contains a flowing element. Choose an empty cell.</p>
          )}
          <div className="gc-table" ref={table}>
            <Container
              parentId={TABLE}
              chrome={elementChrome}
              viewport={TABLE_VIEWPORT}
              className="windease-zone windease-zone--unclipped"
              {...(cellDrop
                ? {
                    dropIntent: ({ point, sourceId }) => {
                      const zone = table.current?.querySelector('[data-node-container]');
                      if (!zone) return { kind: 'reject' };
                      const { items } = layoutRow(store.published, TABLE, UNHOSTED);
                      const cell = gridStrategy.cellAt?.({
                        items,
                        container: TABLE_VIEWPORT,
                        options: TABLE_CONFIG,
                        point: elementFrame(zone).toLayout(point),
                        sourceId,
                      });
                      return cell ? { kind: 'cell', cell } : { kind: 'reject' };
                    },
                  }
                : {})}
              overlay={({ unplaced }) => (
                <p className="gc-unplaced" data-testid="unplaced" role="status">
                  Unplaced: {unplaced.length > 0 ? unplaced.join(', ') : 'none'}
                </p>
              )}
            />
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const LIBRARY = asNodeId('app-library');
const DOCK = asNodeId('dock');
const ICON = { w: 56, h: 56 };
const APPS = [
  'Mail',
  'Maps',
  'Music',
  'Notes',
  'Photos',
  'Clock',
  'News',
  'Books',
  'Files',
  'Home',
];
const DOCKED = ['Phone', 'Safari', 'Messages', 'Camera'];

type Justify = 'start' | 'center' | 'end' | 'between' | 'evenly';

function dockStore(justify: Justify, align: Justify): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'grid', config: { cell: ICON, gap: 12, padding: 12, align } },
      id: LIBRARY,
    }),
  );
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'grid',
        config: { cell: ICON, gap: 12, padding: 12, maxItems: 5, justify },
      },
      id: DOCK,
    }),
  );
  for (const [names, parentId] of [
    [APPS, LIBRARY],
    [DOCKED, DOCK],
  ] as const) {
    for (const name of names) {
      const id = asNodeId(name.toLowerCase());
      s.registerNode(
        createNode({ kind: 'panel', focus: true, id, parentId, meta: { title: name } }),
      );
      s.showNode(id);
    }
  }
  return s;
}

const iconChrome: ChromeMap = {
  panel: ({ node }) => (
    <DragHandle nodeId={node.id} className="gc-icon">
      {String(node.meta?.title ?? node.id)}
    </DragHandle>
  ),
};

/** Both grids set `cell: { w: 56, h: 56 }`, so an icon stays 56px square
 *  however wide its grid is, and the columns are however many icons fit
 *  across. The dock's `justify` spaces its icons across the leftover width —
 *  `'evenly'`, as iOS does, and the library's `align` places its rows in the
 *  leftover height. Drag icons between the library and the dock; the dock's
 *  `maxItems: 5` refuses a sixth. */
export const Dock: Story<{ justify: Justify; align: Justify }> = ({ justify, align }) => {
  const [store] = useState(() => dockStore(justify, align));
  useEffect(() => {
    store.transact(() => {
      store.updateContainerConfig(DOCK, { justify });
      store.updateContainerConfig(LIBRARY, { align });
    }, 'dock alignment');
  }, [store, justify, align]);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="gc-springboard">
            <Container
              parentId={LIBRARY}
              chrome={iconChrome}
              viewport={{ w: 480, h: 220 }}
              className="windease-zone"
            />
            <Container
              parentId={DOCK}
              chrome={iconChrome}
              viewport={{ w: 480, h: 80 }}
              className="windease-zone gc-dock"
            />
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

Dock.args = { justify: 'evenly', align: 'start' };

Dock.argTypes = {
  justify: { options: ['start', 'center', 'end', 'between', 'evenly'], control: { type: 'radio' } },
  align: { options: ['start', 'center', 'end', 'between', 'evenly'], control: { type: 'radio' } },
};

const SHEET = asNodeId('sheet');
const SHEET_COLS = ['', 'A', 'B', 'C', 'D', 'E'];
const SHEET_ROWS = 8;
/** The row-number column and A–B hold pixels; C and D split what is left, so
 *  the seam between them trades width; E holds pixels. */
const SHEET_TRACKS = {
  cols: [40, 96, 96, { share: 1 }, { share: 1 }, 72],
  rows: [28],
};

function sheetStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'grid',
        config: { gap: 1, resizable: true, cell: { h: 26 }, tracks: SHEET_TRACKS },
      },
      id: SHEET,
    }),
  );
  for (let row = 0; row <= SHEET_ROWS; row++) {
    SHEET_COLS.forEach((letter, col) => {
      const header = row === 0 || col === 0;
      const title = row === 0 ? letter : col === 0 ? String(row) : `${letter}${row}`;
      const id = asNodeId(row === 0 && col === 0 ? 'corner' : `cell-${title}`);
      s.registerNode(
        createNode({ kind: 'panel', focus: true, id, parentId: SHEET, meta: { title, header } }),
      );
      s.showNode(id);
    });
  }
  return s;
}

const sheetChrome: ChromeMap = {
  panel: ({ node }) => (
    <div className={node.meta?.header ? 'gc-sheet-cell gc-sheet-cell--header' : 'gc-sheet-cell'}>
      {String(node.meta?.title ?? '')}
    </div>
  ),
};

function TracksReadout({ id }: { id: NodeId }) {
  const tracks = (useNode(id)?.container?.config as { tracks?: unknown } | undefined)?.tracks;
  return (
    <p className="gc-readout">
      tracks: <code data-testid="tracks">{JSON.stringify(tracks)}</code>
    </p>
  );
}

/** A spreadsheet from `tracks`: pixel columns keep their width, the two share
 *  columns split the rest, and the header row is taller than the 26px rows
 *  `cell.h` gives the others. Drag the line after a column letter or a row
 *  number, or Tab to it and press an arrow. The drag writes the new sizes back
 *  into the grid's config, shown below the sheet. */
export const Spreadsheet: Story = () => {
  const store = useMemo(sheetStore, []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="gc-sheet">
          <Container
            parentId={SHEET}
            chrome={sheetChrome}
            viewport={{ w: 640, h: 280 }}
            className="windease-zone gc-sheet__grid"
            affordances
          />
        </div>
        <TracksReadout id={SHEET} />
      </StrategyRegistryProvider>
    </Provider>
  );
};

const BOARD = asNodeId('dashboard');
const BOARD_VIEWPORT = { w: 640, h: 480 };
const BOARD_CONFIG = { cols: 12, cell: { h: 30 }, gap: 8, padding: 8, resizable: true };
/** [id, title, col, row, cols, rows] on a 12-column board. Load and Uptime are
 *  stated lower than anything above them, so gravity lifts them. */
const PANELS: readonly [string, string, number, number, number, number][] = [
  ['cpu', 'CPU', 0, 0, 4, 3],
  ['mem', 'Memory', 4, 0, 4, 3],
  ['disk', 'Disk', 8, 0, 4, 2],
  ['net', 'Network', 8, 2, 4, 2],
  ['load', 'Load', 0, 5, 6, 3],
  ['uptime', 'Uptime', 6, 9, 6, 2],
];

function boardStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'grid',
        config: { ...BOARD_CONFIG, compact: 'up' },
      },
      id: BOARD,
    }),
  );
  for (const [name, title, col, row, cols, rows] of PANELS) {
    const id = asNodeId(name);
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id, parentId: BOARD, meta: { title } }),
    );
    s.patchPlacement(id, { cell: { col, row }, span: { cols, rows } });
    s.showNode(id);
  }
  return s;
}

const boardChrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="windease-panel">
      <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
    </div>
  ),
};

function CompactToggle({ store }: { store: Store }) {
  const on = (useNode(BOARD)?.container?.config as { compact?: string } | undefined)?.compact;
  return (
    <label className="gc-controls">
      <input
        type="checkbox"
        data-testid="compact-toggle"
        checked={on === 'up'}
        onChange={(e) => {
          const compact = e.currentTarget.checked ? 'up' : undefined;
          store.transact(() => {
            if (!compact) {
              const { items } = layoutRow(store.published, BOARD, UNHOSTED);
              const { unplaced } = gridGeometry(items, BOARD_VIEWPORT, BOARD_CONFIG);
              if (unplaced.length > 0) {
                for (const [id, , , , cols, rows] of PANELS) {
                  store.patchPlacement(asNodeId(id), { span: { cols, rows } });
                }
              }
            }
            store.updateContainerConfig(BOARD, { compact });
          }, 'toggle dashboard compaction');
        }}
      />
      compact: 'up'
    </label>
  );
}

/** A dashboard with gravity. `compact: 'up'` floats each panel into the free
 *  rows above it, so Load and Uptime sit right under the panels over them
 *  although their cells say rows 5 and 9. Drag a panel's bottom edge: growing
 *  Disk pushes Network down instead of stopping at it. Untick the box to see
 *  the rows the cells state. If the new sizes overlap those cells, the
 *  original spans return so every panel remains visible. */
export const Dashboard: Story = () => {
  const store = useMemo(boardStore, []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <CompactToggle store={store} />
        <div className="gc-board">
          <Container
            parentId={BOARD}
            chrome={boardChrome}
            viewport={BOARD_VIEWPORT}
            className="windease-zone"
            affordances
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** The column count that fits the container, rather than the one that squares
 *  the count. Drag the container's width and height: under `wide` the tiling
 *  never moves — it is `ceil(sqrt(n))` whatever shape it is squaring inside —
 *  while under `fit` the columns follow the shape and the cells stay as square
 *  and as large as the box allows. Switch between them at one narrow width to
 *  see what `wide` leaves on the table. */
const FIT_ZONE = asNodeId('grid-fitted');
const FIT_GAP = 8;
const FIT_PADDING = 8;

type Orientation = 'wide' | 'tall' | 'fit';

function FitControls({
  orientation,
  onOrientation,
  count,
  width,
  height,
}: {
  orientation: Orientation;
  onOrientation: (orientation: Orientation) => void;
  count: number;
  width: number;
  height: number;
}) {
  const items: LayoutItem[] = Array.from({ length: count }, (_, i) => ({ id: `fit-${i + 1}` }));
  const { cols, rows } = gridTiling(
    items,
    { orientation, gap: FIT_GAP, padding: FIT_PADDING },
    { w: width, h: height },
  );
  return (
    <>
      <label className="gc-controls">
        orientation
        <select
          data-testid="fit-orientation"
          value={orientation}
          onChange={(e) => onOrientation(e.target.value as Orientation)}
        >
          <option value="fit">fit</option>
          <option value="wide">wide</option>
          <option value="tall">tall</option>
        </select>
      </label>
      <p data-testid="fit-tiling">
        {cols} × {rows}
      </p>
    </>
  );
}

export const FittedGrid: Story<{ tileCount: number; width: number; height: number }> = ({
  tileCount,
  width,
  height,
}) => {
  const [orientation, setOrientation] = useState<Orientation>('fit');
  return (
    <>
      <FitControls
        orientation={orientation}
        onOrientation={setOrientation}
        count={tileCount}
        width={width}
        height={height}
      />
      <FitBoard
        key={tileCount}
        count={tileCount}
        orientation={orientation}
        width={width}
        height={height}
      />
    </>
  );
};

function FitBoard({
  count,
  orientation,
  width,
  height,
}: {
  count: number;
  orientation: Orientation;
  width: number;
  height: number;
}) {
  const [store] = useState(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: {
          strategyId: 'grid',
          config: { orientation, gap: FIT_GAP, padding: FIT_PADDING },
        },
        id: FIT_ZONE,
      }),
    );
    for (let i = 0; i < count; i++) {
      const id = asNodeId(`fit-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: FIT_ZONE,
          meta: { title: String(i + 1) },
        }),
      );
      s.showNode(id);
    }
    return s;
  });
  const appliedOrientation = useRef(orientation);
  useEffect(() => {
    if (appliedOrientation.current === orientation) return;
    store.updateContainerConfig(FIT_ZONE, { orientation });
    appliedOrientation.current = orientation;
  }, [store, orientation]);

  const chrome: ChromeMap = {
    panel: ({ node }) => (
      <div className="windease-panel">
        <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
      </div>
    ),
  };

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width, height }}>
          <Container
            parentId={FIT_ZONE}
            chrome={chrome}
            viewport={{ w: width, h: height }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
}

FittedGrid.args = { tileCount: 10, width: 300, height: 450 };

FittedGrid.argTypes = {
  tileCount: { control: { type: 'range', min: 1, max: 16, step: 1 } },
  width: { control: { type: 'range', min: 160, max: 900, step: 20 } },
  height: { control: { type: 'range', min: 160, max: 700, step: 20 } },
};

const FROZEN = asNodeId('frozen-sheet');
const FROZEN_COLS = 10;
const FROZEN_ROWS = 30;
const frozenLetter = (c: number) => String.fromCharCode(64 + c);

function makeFrozenStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: FROZEN,
      container: {
        strategyId: 'grid',
        config: {
          cols: FROZEN_COLS,
          gap: 1,
          cell: { w: 64, h: 20 },
          tracks: { cols: [32] },
          overflowMode: 'scroll',
        },
      },
    }),
  );
  for (let r = 0; r < FROZEN_ROWS; r++) {
    for (let c = 0; c < FROZEN_COLS; c++) {
      const id = asNodeId(`sheet-${r}-${c}`);
      const sticky = r === 0 && c === 0 ? true : r === 0 ? 'y' : c === 0 ? 'x' : undefined;
      const title = r === 0 ? (c === 0 ? '' : frozenLetter(c)) : c === 0 ? String(r) : '';
      s.registerNode(
        createNode({
          kind: r === 0 || c === 0 ? 'heading' : 'sheet-cell',
          id,
          parentId: FROZEN,
          meta: { title },
          ...(sticky === undefined ? {} : { placement: { sticky } }),
        }),
      );
      s.showNode(id);
    }
  }
  return s;
}

const frozenChrome: ChromeMap = {
  heading: ({ node }) => <div className="gc-sheet-heading">{String(node.meta?.title ?? '')}</div>,
  'sheet-cell': () => <div className="gc-sheet-cell" />,
};

/**
 * A spreadsheet with its headings frozen, as Excel's Freeze Panes does. Row 1
 * sets `placement.sticky: 'y'` and holds at the top, the row-number gutter sets
 * `'x'` and holds at the left, and the corner sets `true` and holds at both.
 */
export const FrozenHeaders: Story = () => {
  const store = useMemo(makeFrozenStore, []);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <section
          ref={scrollRef}
          className="gc-sheet-scroller"
          data-testid="sheet-scroller"
          aria-label="Frozen spreadsheet"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: The sheet supports keyboard scrolling.
          tabIndex={0}
        >
          <Container
            parentId={FROZEN}
            chrome={frozenChrome}
            viewport={{ w: 360, h: 200 }}
            scrollRef={scrollRef}
            className="windease-zone"
          />
        </section>
        <p className="gc-hint">
          Scroll the sheet either way. The column letters stay along the top, the row numbers down
          the left, and the corner stays put.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};
