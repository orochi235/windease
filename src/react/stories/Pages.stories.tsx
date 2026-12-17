export default { title: 'Pages' };

import type { Story } from '@ladle/react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  createNode,
  type DropIntent,
  desktopStrategy,
  gridStrategy,
  type NodeId,
  type PageAffordanceMeta,
  pageStrategy,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  type DropIntentContext,
  FocusProvider,
  GeometryProvider,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
  useDragController,
  useStore,
} from '../index.js';
import { PageDots } from './PageDots.js';
import './pages.css';
import './windease.css';

const STRATEGIES = {
  desktops: pageStrategy(desktopStrategy()) as never,
  tiles: pageStrategy(gridStrategy) as never,
  inbox: stripStrategy as never,
};

const BAR = 28;
const PAGES = 4;
const DESK = asNodeId('desk');
const INBOX = asNodeId('inbox');
const TILES = asNodeId('tiles');
const PAGE_BUTTON = 'button[data-affordance^="page:"]';

/** The switcher's dots, and Page Up / Page Down to flip pages. */
function PageBar({
  layout,
  scope,
}: {
  layout: OverlayContext;
  scope: RefObject<HTMLElement | null>;
}) {
  const current = layout.affordances
    .filter(({ id }) => id.startsWith('page:'))
    .map(({ meta }) => meta as PageAffordanceMeta)
    .find(({ current }) => current);
  const { command } = layout;
  const page = current?.page;
  const count = current?.count;
  const drag = useDragController();
  useEffect(() => {
    const story = scope.current;
    if (!story || page === undefined || count === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as Element | null)?.closest?.('select, input, textarea')) return;
      const type = e.key === 'PageDown' ? 'next' : e.key === 'PageUp' ? 'prev' : undefined;
      if (!type || (type === 'prev' ? page === 0 : page + 1 >= count)) return;
      e.preventDefault();
      drag.cancel();
      command({ type });
    };
    const onPageClick = (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest?.(PAGE_BUTTON);
      if (button && button.getAttribute('aria-current') !== 'page') drag.cancel();
    };
    story.addEventListener('keydown', onKey);
    story.addEventListener('click', onPageClick, true);
    return () => {
      story.removeEventListener('keydown', onKey);
      story.removeEventListener('click', onPageClick, true);
    };
  }, [command, count, drag, page, scope]);
  return <PageDots layout={layout} />;
}

function PageSelect({
  id,
  page,
  scope,
}: {
  id: NodeId;
  page: unknown;
  scope: RefObject<HTMLElement | null>;
}) {
  const store = useStore();
  return (
    <select
      className="pages-move"
      aria-label={`Move ${id} to page`}
      data-testid={`move-${id}`}
      value={typeof page === 'number' ? page : 0}
      onChange={(e) => {
        const next = Number(e.currentTarget.value);
        if (e.currentTarget === e.currentTarget.ownerDocument.activeElement && next !== page) {
          const story = scope.current;
          (
            story?.querySelector<HTMLElement>(`${PAGE_BUTTON}[aria-current="page"]`) ?? story
          )?.focus();
        }
        store.patchPlacement(id, { page: next });
      }}
    >
      {Array.from({ length: PAGES }, (_, p) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: pages are their index.
        <option key={p} value={p}>
          Page {p + 1}
        </option>
      ))}
    </select>
  );
}

function makeDesktops(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: DESK,
      container: { strategyId: 'desktops', config: { pages: PAGES, bar: BAR, raise: 'click' } },
    }),
  );
  s.showNode(DESK);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: INBOX,
      container: { strategyId: 'inbox', config: { axis: 'y', fill: true, gap: 8, padding: 8 } },
    }),
  );
  s.showNode(INBOX);
  const add = (id: string, parentId: NodeId, placement: Record<string, unknown>) => {
    s.registerNode(
      createNode({
        kind: 'window',
        focus: true,
        id: asNodeId(id),
        parentId,
        placement,
        hints: { preferredSize: { w: 180, h: 110 } },
        meta: { title: id },
      }),
    );
    s.showNode(asNodeId(id));
  };
  add('mail', DESK, { page: 0, x: 16, y: 16 });
  add('editor', DESK, { page: 0, x: 120, y: 80 });
  add('music', DESK, { page: 1, x: 40, y: 40 });
  add('notes', DESK, { page: 2, x: 200, y: 30 });
  add('photos', INBOX, {});
  add('terminal', INBOX, {});
  return s;
}

/** Four desktops; each window carries its page. Drag one in from the inbox and
 *  it lands on the desktop shown. */
export const Desktops: Story = () => {
  const store = useMemo(() => makeDesktops(), []);
  const scope = useRef<HTMLElement>(null);
  const chrome: ChromeMap = useMemo(
    () => ({
      window: ({ node }) => (
        <div className="pages-window">
          <DragHandle nodeId={node.id} className="pages-window__bar">
            <span>{String(node.meta?.title ?? node.id)}</span>
          </DragHandle>
          <div className="pages-window__body">
            {node.membership?.parentId === DESK ? (
              <PageSelect id={node.id} page={node.membership.placement.page} scope={scope} />
            ) : (
              'Drag me in'
            )}
          </div>
        </div>
      ),
    }),
    [],
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <FocusProvider>
              <section
                ref={scope}
                className="pages-row"
                aria-label="Virtual desktops"
                // biome-ignore lint/a11y/noNoninteractiveTabindex: The demo has scoped Page Up and Page Down shortcuts.
                tabIndex={0}
              >
                <section className="pages-inbox">
                  <Container parentId={INBOX} chrome={chrome} className="pages-fill" />
                </section>
                <section className="pages-desk">
                  <Container
                    parentId={DESK}
                    chrome={chrome}
                    className="pages-fill"
                    affordances
                    overlay={(layout) => <PageBar layout={layout} scope={scope} />}
                  />
                </section>
              </section>
              <p className="pages-hint">
                Click a page number, or press <kbd>Page Up</kbd> / <kbd>Page Down</kbd>, to switch
                desktops. Each window's menu moves it to another desktop. A window dragged in from
                the left lands on the desktop you are looking at.
              </p>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

function makeTiles(count: number): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: TILES,
      container: {
        strategyId: 'tiles',
        config: { mode: 'flowed', bar: BAR, inner: { cell: { w: 96, h: 72 }, gap: 8 } },
      },
    }),
  );
  s.showNode(TILES);
  for (let i = 1; i <= count; i++) addTile(s, i);
  return s;
}

function addTile(s: Store, n: number): void {
  const id = asNodeId(`tile-${n}`);
  s.registerNode(
    createNode({ kind: 'tile', focus: true, id, parentId: TILES, meta: { title: String(n) } }),
  );
  s.showNode(id);
}

/** A launcher drops a tile before the one under the cursor, reading rows and
 *  then columns; the built-in resolver reads one axis only. */
function beforeTileUnder(
  store: Store,
  scope: HTMLElement | null,
  { rects, point, visibleIndex, sourceId }: DropIntentContext,
): DropIntent {
  for (const button of scope?.querySelectorAll(PAGE_BUTTON) ?? []) {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (point.x >= left && point.x < right && point.y >= top && point.y < bottom) {
      return { kind: 'reject' };
    }
  }
  if (rects.length === 0) {
    // Nothing drawn to drop beside: the tile keeps its own seam among the visible tiles.
    const order = store.getNode(TILES)?.container?.childOrder ?? [];
    const index = order.indexOf(sourceId);
    const visible = (id: NodeId) => store.getNode(id)?.lifecycle.state === 'visible';
    return index < 0
      ? { kind: 'reject' }
      : { kind: 'insert', index: order.slice(0, index).filter(visible).length };
  }
  const seam = rects.filter(
    ({ rect: r }) => r.y + r.h <= point.y || (r.y <= point.y && r.x + r.w <= point.x),
  ).length;
  return { kind: 'insert', index: visibleIndex(seam) };
}

/** Tiles fill a page in order and spill onto the next, like a launcher's app grid. */
export const Flowed: Story = () => {
  const [store] = useState(() => makeTiles(23));
  const [next, setNext] = useState(24);
  const scope = useRef<HTMLElement>(null);
  const chrome: ChromeMap = useMemo(
    () => ({
      tile: ({ node }) => (
        <DragHandle nodeId={node.id} className="pages-tile">
          {String(node.id).slice(5)}
        </DragHandle>
      ),
    }),
    [],
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <section
              ref={scope}
              aria-label="Paged tiles"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: The demo has scoped Page Up and Page Down shortcuts.
              tabIndex={0}
            >
              <div className="pages-tiles">
                <Container
                  parentId={TILES}
                  chrome={chrome}
                  className="pages-fill"
                  affordances
                  dropIntent={(context) => beforeTileUnder(store, scope.current, context)}
                  overlay={(layout) => <PageBar layout={layout} scope={scope} />}
                />
              </div>
              <button
                type="button"
                className="pages-add"
                onClick={() => {
                  addTile(store, next);
                  setNext(next + 1);
                }}
              >
                Add a tile
              </button>
            </section>
          </GeometryProvider>
        </DragProvider>
        <p className="pages-hint">
          Tiles flow onto a new page when this one is full. Click a page number, or press{' '}
          <kbd>Page Up</kbd> / <kbd>Page Down</kbd>, to turn the page. Drag a tile to move it: it
          lands before the tile you drop it on, on whichever page is shown.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};
