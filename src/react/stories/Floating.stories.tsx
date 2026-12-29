export default { title: 'Floating' };

import type { Story } from '@ladle/react';
import { type CSSProperties, useMemo, useState } from 'react';
import {
  asNodeId,
  type Corner,
  createNode,
  deserialize,
  type FloatingSnap,
  floatingStrategy,
  gridStrategy,
  type Node,
  Store,
  serialize,
  stripStrategy,
} from '../../index.js';
import { type ChromeMap, Container, Provider, StrategyRegistryProvider } from '../index.js';
import './floating.css';
import './windease.css';

const STRATEGIES = {
  floating: floatingStrategy(gridStrategy) as never,
  strip: stripStrategy as never,
};

const ZONE_ID = asNodeId('floating-zone');
const LEGEND_ID = asNodeId('legend');
const REFERENCE_ID = asNodeId('legend-reference');

function isZoneFloater(node: Node): boolean {
  return node.membership?.parentId === ZONE_ID && node.membership.placement.floating === true;
}

type LayerComparison = 'none' | 'legend-above' | 'reference-above';

interface Args {
  handleSize: number;
  snapToPanes?: boolean;
  topLeft: boolean;
  topRight: boolean;
  bottomLeft: boolean;
  bottomRight: boolean;
  /** Add a reference floater and put the legend on the top layer when true. */
  layer?: boolean;
  layerComparison?: LayerComparison;
  snap?: FloatingSnap;
  /** Give the tiled panes span seams, which drag through to the grid. */
  resizable?: boolean;
  /** Offer a restore from a snapshot that splits the legend before anything mounts. */
  restore?: boolean;
}

function cornersFrom(args: Args): Corner[] {
  const on: Corner[] = [];
  if (args.topLeft) on.push('top-left');
  if (args.topRight) on.push('top-right');
  if (args.bottomLeft) on.push('bottom-left');
  if (args.bottomRight) on.push('bottom-right');
  return on;
}

/** `corners` arrives joined, so the memo depends on a value rather than a new array each render. */
function useZoneStore(
  handleSize: number,
  snapToPanes: boolean,
  corners: string,
  layerComparison: LayerComparison,
  snap: FloatingSnap | undefined,
  resizable: boolean | undefined,
): Store {
  return useMemo(() => {
    // The store knows its strategies itself, so code that runs before a host mounts names them too.
    const s = new Store({ strategies: STRATEGIES });
    const enabled = corners ? (corners.split(',') as Corner[]) : [];
    const defaultAnchor = enabled.includes('bottom-left')
      ? 'bottom-left'
      : (enabled[0] ?? 'bottom-left');
    s.registerNode(
      createNode({
        kind: 'zone',
        container: {
          strategyId: 'floating',
          config: {
            cols: 2,
            gap: 8,
            padding: 8,
            handleSize,
            snapToPanes,
            inset: 12,
            defaultAnchor,
            snapThreshold: 12,
            ...(snap ? { snap } : {}),
            ...(resizable ? { resizable } : {}),
          },
        },
        id: ZONE_ID,
      }),
    );
    s.showNode(ZONE_ID);
    const registerLegend = () => {
      s.registerNode(
        createNode({
          kind: 'legend',
          id: LEGEND_ID,
          parentId: ZONE_ID,
          // An empty list means "every corner" — the same fallback a bad value gets.
          placement: {
            floating: true,
            snapCorners: enabled.length > 0 ? enabled : undefined,
            layer: layerComparison === 'legend-above' ? 'top' : undefined,
          },
          hints: { preferredSize: { w: 180, h: 110 } },
        }),
      );
      s.showNode(LEGEND_ID);
    };
    const compareLayers = layerComparison !== 'none';
    if (compareLayers) registerLegend();
    for (let i = 0; i < 4; i++) {
      const id = asNodeId(`panel-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: ZONE_ID,
          meta: { title: `Pane ${i + 1}` },
        }),
      );
      s.showNode(id);
    }
    if (!compareLayers) registerLegend();
    else {
      s.registerNode(
        createNode({
          id: REFERENCE_ID,
          kind: 'reference',
          parentId: ZONE_ID,
          placement: { floating: true },
          hints: { preferredSize: { w: 142, h: 140 } },
        }),
      );
      s.showNode(REFERENCE_ID);
    }
    return s;
  }, [handleSize, snapToPanes, corners, layerComparison, snap, resizable]);
}

function addPane(store: Store) {
  // A split moves pane 2 into a group, so counting the zone's own panels would reuse an id.
  let n = 1;
  while (store.truth.getNode(asNodeId(`panel-${n}`))) n++;
  const id = asNodeId(`panel-${n}`);
  store.registerNode(
    createNode({ kind: 'panel', focus: true, id, parentId: ZONE_ID, meta: { title: `Pane ${n}` } }),
  );
  store.showNode(id);
}

const SPLIT_ID = asNodeId('panel-2-split');

/** Split pane 2, or undo that. Either way another child takes over pane 2's slot. */
function toggleSplit(store: Store) {
  const half = asNodeId('panel-2b');
  if (store.truth.getNode(SPLIT_ID)) {
    // Removing the second half leaves one child, so the group gives its slot back.
    store.unregisterNode(half);
    return;
  }
  store.transact(() => {
    store.split(asNodeId('panel-2'), { direction: 'y', groupId: SPLIT_ID, newIds: [half] });
    store.setAutoUnsplit(SPLIT_ID, true);
    store.setMeta(half, { title: 'Pane 2b' });
  });
}

const LEGEND_SPLIT_ID = asNodeId('legend-split');

/** What a reload does: a new store from a snapshot of this one. The split runs on it before
 *  any host has drawn it, so only the store's own registry knows the zone floats. */
function restoreAndSplitLegend(store: Store): Store {
  const restored = new Store({ strategies: STRATEGIES });
  deserialize(restored, JSON.parse(JSON.stringify(serialize(store))));
  restored.splitInto(asNodeId('panel-4'), LEGEND_ID, {
    id: LEGEND_SPLIT_ID,
    axis: 'y',
    edge: 'end',
  });
  return restored;
}

function FloatingZone(args: Args) {
  const corners = cornersFrom(args);
  const layerComparison =
    args.layerComparison ??
    (args.layer === undefined ? 'none' : args.layer ? 'legend-above' : 'reference-above');
  const built = useZoneStore(
    args.handleSize,
    args.snapToPanes ?? false,
    corners.join(','),
    layerComparison,
    args.snap,
    args.resizable,
  );
  const [restored, setRestored] = useState<{ from: Store; store: Store } | null>(null);
  const store = restored?.from === built ? restored.store : built;
  const [clicks, setClicks] = useState(0);
  const { handleSize, snapToPanes } = args;
  const storeKey = [
    handleSize,
    snapToPanes,
    corners.join(','),
    layerComparison,
    args.snap,
    args.resizable,
    store === built ? 'built' : 'restored',
  ].join('|');

  const chrome = useMemo<ChromeMap>(() => {
    const dragBandStyle = { '--legend-handle': `${handleSize}px` } as CSSProperties;
    const handleLabel = handleSize === 0 ? 'whole panel' : `${handleSize}px band`;
    const groupSize = { width: '100%', height: '100%' };
    const floatingGroupStyle: CSSProperties = {
      ...groupSize,
      boxSizing: 'border-box',
      paddingTop: handleSize,
    };
    return {
      panel: ({ node }) => <div className="story-panel">{String(node.meta?.title ?? node.id)}</div>,
      group: ({ node }) => {
        const content = (
          <Container parentId={node.id} chrome={chrome} affordances style={groupSize} />
        );
        // The wrapper owns the drag band after the legend docks inside it.
        return node.membership?.parentId === ZONE_ID &&
          node.membership.placement.floating === true ? (
          <div style={floatingGroupStyle}>{content}</div>
        ) : (
          content
        );
      },
      reference: () => <div className="floating-legend floating-legend--reference">Reference</div>,
      legend: ({ node }) => {
        const floating = isZoneFloater(node);
        return (
          <div className="floating-legend">
            <div className="floating-legend__body" style={floating ? dragBandStyle : undefined}>
              <button
                type="button"
                className="floating-legend__button"
                data-testid="legend-button"
                onClick={() => setClicks((c) => c + 1)}
              >
                clicked <span data-testid="legend-clicks">{clicks}</span>
              </button>
              {floating ? (
                <>
                  <span>
                    handle <strong>{handleLabel}</strong>
                  </span>
                  <span>
                    {args.snap === 'fill' ? (
                      <>
                        fills <strong>the pane under the pointer</strong>
                      </>
                    ) : (
                      <>
                        snaps to <strong>{snapToPanes ? 'panes + zone' : 'zone'}</strong>
                      </>
                    )}
                  </span>
                </>
              ) : (
                <span>Docked in split</span>
              )}
            </div>
          </div>
        );
      },
    };
  }, [handleSize, snapToPanes, clicks, args.snap]);

  return (
    <>
      <Provider key={storeKey} store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          {/* The drag zone is painted by CSS off `data-affordance-kind`, so the
            hit area the strategy emitted is what you see, not a guess at it. */}
          <div className="floating-stage">
            {/* No `viewport`: the zone measures its own content box, so the
              container the strategy places against is exactly what renders. */}
            <Container
              parentId={ZONE_ID}
              chrome={chrome}
              affordances={true}
              className="windease-zone"
            />
          </div>
        </StrategyRegistryProvider>
      </Provider>
      {args.restore ? (
        <p className="floating-hint">
          <button
            type="button"
            data-testid="restore-split"
            aria-disabled={store !== built}
            onClick={() => {
              if (store === built)
                setRestored({ from: built, store: restoreAndSplitLegend(store) });
            }}
          >
            Restore from a snapshot and split the legend
          </button>{' '}
          Drag the legend somewhere, then restore: the split takes the legend’s place before the
          zone mounts again.
        </p>
      ) : null}
      {args.snap === 'fill' ? (
        <>
          <p className="floating-hint">
            <button type="button" data-testid="add-pane" onClick={() => addPane(store)}>
              Add a pane
            </button>{' '}
            <button type="button" data-testid="toggle-split" onClick={() => toggleSplit(store)}>
              Split pane 2, or undo it
            </button>
          </p>
          <p className="floating-hint">
            The blue wash is the drag handle. Drop the legend on a pane and it fills that pane, and
            keeps filling it when adding a pane reflows the grid, or when splitting pane 2 puts a
            group in its place. Drag it off the pane and it goes back to its own size.
          </p>
        </>
      ) : store === built ? (
        <p className="floating-hint">
          The blue wash is the drag handle. Snapping corners:{' '}
          <strong>
            {corners.length === 4 || corners.length === 0 ? 'all four' : corners.join(', ')}
          </strong>
          , capturing within 12px of {args.snapToPanes ? 'a pane or the zone' : 'the zone'}.
        </p>
      ) : null}
    </>
  );
}

/** A title-bar band drags, and the panel's own button stays clickable. */
export const HandleBand: Story<Args> = (args) => <FloatingZone {...args} />;
const bandArgs = {
  handleSize: 24,
  topLeft: false,
  topRight: true,
  bottomLeft: true,
  bottomRight: true,
};
HandleBand.args = { ...bandArgs, snapToPanes: false };

/** The default `handleSize` of 0: the handle covers the panel and eats its clicks. */
export const WholePanelHandle: Story<Args> = (args) => <FloatingZone {...args} />;
WholePanelHandle.args = { ...HandleBand.args, handleSize: 0 };

/** Every pane corner is a snap target too, not just the zone's four. */
export const SnapToPanes: Story<Args> = (args) => <FloatingZone {...args} />;
SnapToPanes.args = {
  handleSize: 24,
  snapToPanes: true,
  topLeft: true,
  topRight: true,
  bottomLeft: true,
  bottomRight: true,
};

/** The layer control raises the earlier legend above the overlapping reference. */
export const TopLayer: Story<Args> = (args) => <FloatingZone {...args} />;
TopLayer.args = { ...HandleBand.args, layer: true };

/** `snap: 'fill'`, as FancyZones does it: a dropped legend fills the pane under the pointer. */
export const SnapFill: Story<Args> = (args) => <FloatingZone {...args} />;
SnapFill.args = { ...bandArgs, snap: 'fill', layerComparison: 'none' };
SnapFill.argTypes = {
  layerComparison: {
    options: ['none', 'legend-above', 'reference-above'],
    control: { type: 'select' },
  },
};

/** The panes' span seams belong to the grid under the legend, and drag through to it. */
export const ResizableTiles: Story<Args> = (args) => <FloatingZone {...args} />;
ResizableTiles.args = { ...HandleBand.args, resizable: true };

/** A snapshot restore, then a split of the floated legend before any host mounts: the group
 *  keeps the legend's slot, because the store itself knows the zone's floating strategy. */
export const RestoreThenSplit: Story<Args> = (args) => <FloatingZone {...args} />;
RestoreThenSplit.args = { ...HandleBand.args, restore: true };
