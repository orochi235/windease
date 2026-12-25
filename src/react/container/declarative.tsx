import { type CSSProperties, useContext, useLayoutEffect, useRef } from 'react';
import { raiseModeFor } from '../../focus/arrangement.js';
import type { VisibleRect } from '../../index.js';
import { useFlowGeometry } from '../focus/useFlowGeometry.js';
import { GeometryOwnership } from '../focus/useGeometrySource.js';
import { usePublishGeometry } from '../focus/usePublishGeometry.js';
import { useChildren, useNode } from '../hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from '../LayoutContext.js';
import {
  ChildRegistryContext,
  ParentScope,
  useChildRegistryFromContext,
  useParentId,
  usePresetChildRegistry,
} from '../ParentContext.js';
import { Context, useStore } from '../Provider.js';
import { usePresetFlowLayout } from '../presets/layout-hooks.js';
import { useSiblingOrder } from '../presets/sibling-order.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { flowPaintDepth } from './flow.js';
import { CONTAINER_BASE, type DeclarativeContainerProps } from './props.js';

const DECLARATIVE_LAYOUT: LayoutInfo = {
  placements: new Map(),
  unplaced: [],
  settleMs: 0,
  mode: 'flow',
};

export function DeclarativeContainer(props: DeclarativeContainerProps) {
  const { parentId } = props;
  if (useContext(Context)) return <DeclarativeStoreContainer {...props} />;
  return (
    <div {...declarativeBox(props)}>
      <LayoutScope value={{ ...DECLARATIVE_LAYOUT, containerId: parentId }}>
        <ParentScope parentId={parentId}>{props.children}</ParentScope>
      </LayoutScope>
    </div>
  );
}

function declarativeBox({ parentId, viewport, className, style }: DeclarativeContainerProps) {
  const size = viewport
    ? { width: viewport.w, height: viewport.h }
    : { width: '100%', height: '100%' };
  return {
    className,
    style: { ...CONTAINER_BASE, ...size, ...style } as CSSProperties,
    'data-node-container': parentId,
    'data-node-container-root': '',
  };
}

const NO_VISIBLE_RECT: VisibleRect = { x: 0, y: 0, w: 0, h: 0 };

/** Hosts declared children for a container node: CSS arranges them, and the store follows. */
function DeclarativeStoreContainer(props: DeclarativeContainerProps) {
  const { parentId, sort } = props;
  const ref = useRef<HTMLDivElement | null>(null);
  const store = useStore();
  const parent = useNode(parentId);
  const children = useChildren(parentId);
  const strategies = useOptionalStrategyRegistry();
  const state = parent?.lifecycle.state;
  const hidden = state === 'hidden' || state === 'destroyed';

  // Inside a preset for the same node, that preset already collects the children.
  const ownRegistry = usePresetChildRegistry();
  const enclosingRegistry = useChildRegistryFromContext();
  const nested = useParentId() === parentId;
  const registry = nested ? enclosingRegistry : ownRegistry;
  useLayoutEffect(() => (ref.current ? ownRegistry.bind(ref.current) : undefined), [ownRegistry]);
  useSiblingOrder(parentId, ref, nested ? null : ownRegistry, sort);

  const parentLayout = useLayoutContext();
  const undrawn = children.filter(({ id }) => !registry.entry(id)).map(({ id }) => id);
  const geometryOwner = usePublishGeometry(parentId, ref, {
    placements: DECLARATIVE_LAYOUT.placements,
    unplaced: undrawn,
    visible: NO_VISIBLE_RECT,
    mode: 'flow',
  });
  useFlowGeometry(
    parentId,
    ref,
    // A preset that places this same node publishes its children's rects itself.
    parent?.container !== undefined && !hidden && !(nested && parentLayout.mode === 'placed'),
    undefined,
    parentLayout.mode === 'placed',
    geometryOwner,
  );

  const flow = usePresetFlowLayout(parentId, true, children, registry, sort !== undefined);
  const flowDepth = flowPaintDepth(
    children,
    raiseModeFor(store.published, parent, strategies ?? undefined) !== undefined,
  );
  const box = declarativeBox(props);
  return (
    <div {...box} ref={ref} style={hidden ? { ...box.style, display: 'none' } : box.style}>
      <LayoutScope
        value={{
          ...DECLARATIVE_LAYOUT,
          containerId: parentId,
          ...flow,
          ...(flowDepth ? { flowDepth } : {}),
        }}
      >
        <ChildRegistryContext.Provider value={registry}>
          <GeometryOwnership.Provider value={geometryOwner}>
            <ParentScope parentId={parentId}>{props.children}</ParentScope>
          </GeometryOwnership.Provider>
        </ChildRegistryContext.Provider>
      </LayoutScope>
    </div>
  );
}
