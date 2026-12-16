export default { title: 'Exotic / Grid' };

import type { Story } from '@ladle/react';
import { type ReactNode, useMemo, useRef } from 'react';
import { asNodeId, gridStrategy, type Node, type NodeId, nodeToLayoutItem } from '../../index.js';
import { GRID_STRATEGIES, PRESETS } from '../../nuts/grid-scenarios/index.js';
import { pixelPageOrder } from '../../nuts/grid-scenarios/presets/pixel.js';
import { WIN10_GROUP_TITLE_HEIGHT } from '../../nuts/grid-scenarios/presets/windows.js';
import { type Preset, presetNodes, presetToStore } from '../../nuts/preset.js';
import {
  type ChromeHandler,
  Container,
  DragProvider,
  type DropIntentContext,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
  useChildren,
  useDragState,
  useNode,
  useStore,
} from '../index.js';
import '../styles.css';
import './exotic-grid.css';
import { nearestDropRect } from './nearestDropRect.js';
import { PageDots } from './PageDots.js';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';

const titleOf = (node: Node) => String(node.meta?.title ?? node.id);
const win10GroupInsets = { top: WIN10_GROUP_TITLE_HEIGHT + 2, right: 2, bottom: 2, left: 2 };
const win10MapInsets = { productivity: win10GroupInsets, explore: win10GroupInsets };

function spanLabel(node: Node): string | null {
  const span = node.membership?.placement?.span as { cols?: number; rows?: number } | undefined;
  if (!span) return null;
  return `Requested ${span.cols ?? 1}×${span.rows ?? 1}`;
}

/** The hover verdict for `id`, as the frame class the e2e spec reads. */
function useVerdictClass(id: NodeId, base: string): string {
  const drag = useDragState();
  if (drag?.hover?.targetId !== id) return base;
  return `${base} ${drag.hover.accepted ? 'xg-frame--accept' : 'xg-frame--reject'}`;
}

const paged = (node: { container?: { strategyId: string } | undefined }) =>
  node.container?.strategyId.startsWith('page-') === true;

function dockDropIntent({ rects, point, visibleIndex }: DropIntentContext) {
  const seam = rects.findIndex(({ rect }) => point.x < rect.x + rect.w / 2);
  return { kind: 'insert' as const, index: visibleIndex(seam === -1 ? rects.length : seam) };
}

function homeScreenDropIntent({ rects, point, visibleIndex }: DropIntentContext) {
  const index = nearestDropRect(rects, point);
  const target = rects[index]?.rect;
  const seam = target ? index + Number(point.x >= target.x + target.w / 2) : 0;
  return { kind: 'insert' as const, index: visibleIndex(seam) };
}

function columnDropIntent({ rects, point, visibleIndex }: DropIntentContext) {
  let seam = 0;
  let across = Infinity;
  let along = Infinity;
  for (const [index, { rect }] of rects.entries()) {
    const x = Math.max(rect.x - point.x, point.x - (rect.x + rect.w), 0);
    const y = Math.max(rect.y - point.y, point.y - (rect.y + rect.h), 0);
    if (x < across || (x === across && y < along)) {
      across = x;
      along = y;
      seam = index + (point.y < rect.y + rect.h / 2 ? 0 : 1);
    }
  }
  return { kind: 'insert' as const, index: visibleIndex(seam) };
}

function GroupFrame({ node }: { node: Node }) {
  const className = useVerdictClass(node.id, withMetaClass('xg-group xg-frame', node));
  const store = useStore();
  const onChildOrderChange = useMemo(() => pixelPageOrder(store), [store]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const options = node.container?.config as { overflowMode?: string } | undefined;
  const scrolls = options?.overflowMode === 'scroll';
  const dropIntent =
    node.id === 'ios-page'
      ? homeScreenDropIntent
      : node.id === 'ios-dock' || node.id === 'mac-dock'
        ? dockDropIntent
        : undefined;
  return (
    <section className={className} data-testid={`frame-${node.id}`}>
      <header className="xg-group__title">{titleOf(node)}</header>
      <div
        className={scrolls ? 'xg-group__body xg-group__body--scroll' : 'xg-group__body'}
        ref={scrollRef}
      >
        <Container
          parentId={node.id}
          chrome={chrome}
          affordances
          {...(scrolls ? { scrollRef } : {})}
          {...(node.meta?.fixedPixelIconSlots === true ? { onChildOrderChange } : {})}
          {...(dropIntent ? { dropIntent } : {})}
          {...(paged(node)
            ? { overlay: (layout: OverlayContext) => <PageDots layout={layout} /> }
            : {})}
        />
      </div>
    </section>
  );
}

/** A tile drags only where its container declares `reorder`; under `'handle'`
 *  its title is the handle. */
function Tile({ node }: { node: Node }) {
  const span = spanLabel(node);
  const legend = node.meta?.legend;
  return (
    <div className={withMetaClass('xg-tile', node)}>
      <span className="xg-tile__title" data-windease-handle>
        {typeof legend === 'string' ? legend : titleOf(node)}
      </span>
      {span ? <span className="xg-tile__span">{span}</span> : null}
    </div>
  );
}

const chrome: ChromeHandler = ({ node }) =>
  node.container ? <GroupFrame node={node} /> : <Tile node={node} />;

/** childOrder and grid's `unplaced` for one container — what a drop changes
 *  that the canvas cannot show, since unplaced children render nowhere. */
function Readout({ id, title }: { id: NodeId; title: string }) {
  const parent = useNode(id);
  const visible = useChildren(id).filter((c) => c.lifecycle.state === 'visible');
  const order = (
    <output className="xg-readout__order" data-testid={`order-${id}`}>
      {visible.map((c) => c.id).join(',')}
    </output>
  );
  // A paged grid flows what one page cannot hold onto the next: its dots are the readout.
  if (parent && paged(parent)) {
    return (
      <div className="xg-readout__row">
        <dt>{title}</dt>
        <dd>
          {visible.length} children, paged
          {order}
        </dd>
      </div>
    );
  }
  // `unplaced` in squeeze mode depends on the container only through a fixed
  // `cell.w` with no `cols`, which no preset uses.
  const unplaced =
    gridStrategy.layout({
      items: visible.map(nodeToLayoutItem),
      container: { w: 1, h: 1 },
      state: undefined,
      options: (parent?.container?.config ?? {}) as Record<string, unknown>,
    }).unplaced ?? [];
  return (
    <div className="xg-readout__row">
      <dt>{title}</dt>
      <dd>
        {visible.length} children, unplaced:{' '}
        <output data-testid={`unplaced-${id}`}>
          {unplaced.length ? unplaced.join(',') : '(none)'}
        </output>
        {order}
      </dd>
    </div>
  );
}

function RootFrame({
  id,
  className,
  children,
}: {
  id: NodeId;
  className: string;
  children: ReactNode;
}) {
  const root = useNode(id);
  return (
    <div
      className={useVerdictClass(id, withMetaClass(`xg-root xg-frame ${className}`, root))}
      data-testid={`frame-${id}`}
    >
      {children}
    </div>
  );
}

function PresetView({ preset }: { preset: Preset }) {
  const store = useMemo(() => presetToStore(preset), [preset]);
  const grids = presetNodes(preset)
    .map(({ node }) => node)
    .filter((n) => n.strategy === 'grid' || n.strategy === 'page-grid');
  const rootId = asNodeId(preset.mechanics.id);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const config = preset.mechanics.config;
  const scrolls = config?.overflowMode === 'scroll';
  const columnFlow = preset.mechanics.strategy === 'grid' && config?.flow === 'column';
  const container = (
    <Container
      parentId={rootId}
      chrome={chrome}
      viewport={preset.viewport}
      affordances
      {...(columnFlow ? { dropIntent: columnDropIntent } : {})}
      {...(scrolls ? { scrollRef } : {})}
    />
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={GRID_STRATEGIES}>
        <DragProvider>
          <PresetInfo preset={preset} />
          <PresetStyle preset={preset} />
          <RootFrame
            id={rootId}
            className={`${presetClass(preset)}${scrolls ? ' xg-root--scrolling' : ''}`}
          >
            {scrolls ? (
              // The scrollport shrinks while Container keeps the designed layout extent.
              <div
                ref={scrollRef}
                className="xg-scroller"
                style={{ width: preset.viewport.w, height: preset.viewport.h }}
                data-testid="xg-scroller"
              >
                {container}
              </div>
            ) : (
              container
            )}
          </RootFrame>
          <dl className="xg-readout">
            {grids.map((g) => (
              <Readout key={g.id} id={asNodeId(g.id)} title={String(g.meta?.title ?? g.id)} />
            ))}
          </dl>
          <PresetCode
            preset={preset}
            contentInsets={preset.id.startsWith('win10-start-') ? win10MapInsets : undefined}
          />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/**
 * Every grid preset from `nuts/grid-scenarios/`, rendered through the real React
 * layer. Drag a tile by its body into another group; drag a tile's right or
 * bottom edge where the group is resizable. A frame turns green or red with
 * the drop verdict before you release.
 */
export const Presets: Story = () => {
  const [preset, pick, run] = usePresetPick(PRESETS);
  return (
    <div className="xg-story">
      <PresetPicker presets={PRESETS} value={preset} onChange={pick} onReset={run.reset} />
      <PresetView key={run.key} preset={preset} />
    </div>
  );
};
