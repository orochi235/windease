import { type CSSProperties, type RefObject, useContext, useLayoutEffect, useRef } from 'react';
import { readDropConfig } from '../../container-config.js';
import { raiseModeFor } from '../../focus/arrangement.js';
import type { NodeId, VisibleRect } from '../../index.js';
import { declaresNoStrategy } from '../../store/options.js';
import { useDropIntentTarget } from '../dnd/useDropIntentTarget.js';
import { useDropPreview } from '../dnd/useDropPreview.js';
import { useFlowGeometry } from '../focus/useFlowGeometry.js';
import { GeometryOwnership } from '../focus/useGeometrySource.js';
import { usePublishGeometry } from '../focus/usePublishGeometry.js';
import { useChildren, useNode } from '../hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from '../LayoutContext.js';
import {
  ChildRegistryScope,
  ParentScope,
  useChildRegistryOwner,
  usePresetChildRegistry,
} from '../ParentContext.js';
import { Context, useStore } from '../Provider.js';
import { usePresetFlowLayout } from '../presets/layout-hooks.js';
import { useSiblingOrder } from '../presets/sibling-order.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { FlowSplitPreview, flowPaintDepth } from './flow.js';
import { CONTAINER_BASE, type DeclarativeContainerProps } from './props.js';

const DECLARATIVE_LAYOUT: LayoutInfo = {
  placements: new Map(),
  unplaced: [],
  settleMs: 0,
  mode: 'flow',
};

export function DeclarativeContainer(props: DeclarativeContainerProps) {
  const { parentId } = props;
  const provider = useContext(Context);
  const ownerId = useChildRegistryOwner();
  if (provider && ownerId === parentId) {
    return <div {...declarativeBox(props, false)}>{props.children}</div>;
  }
  if (provider) return <DeclarativeStoreContainer {...props} />;
  return (
    <div {...declarativeBox(props)}>
      <LayoutScope value={{ ...DECLARATIVE_LAYOUT, containerId: parentId }}>
        <ParentScope parentId={parentId}>{props.children}</ParentScope>
      </LayoutScope>
    </div>
  );
}

function declarativeBox(
  { parentId, viewport, className, style }: DeclarativeContainerProps,
  root = true,
) {
  const size = viewport
    ? { width: viewport.w, height: viewport.h }
    : { width: '100%', height: '100%' };
  return {
    className,
    style: { ...CONTAINER_BASE, ...size, ...style } as CSSProperties,
    'data-node-container': parentId,
    'data-node-container-root': root ? '' : undefined,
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

  const registry = usePresetChildRegistry();
  useLayoutEffect(() => (ref.current ? registry.bind(ref.current) : undefined), [registry]);
  useSiblingOrder(parentId, ref, registry, sort);

  const parentLayout = useLayoutContext();
  const undrawn = children.filter(({ id }) => !registry.drawsHere(id)).map(({ id }) => id);
  const geometryOwner = usePublishGeometry(parentId, ref, {
    placements: DECLARATIVE_LAYOUT.placements,
    unplaced: undrawn,
    visible: NO_VISIBLE_RECT,
    mode: 'flow',
  });
  useFlowGeometry(
    parentId,
    ref,
    parent?.container !== undefined && !hidden,
    undefined,
    parentLayout.mode === 'placed',
    geometryOwner,
  );

  const flow = usePresetFlowLayout(parentId, true, children, registry, sort !== undefined);
  const config = parent?.container?.config;
  const axis = (config as { axis?: unknown } | undefined)?.axis;
  const drop = readDropConfig(config);
  useDropIntentTarget(parentId, ref, {
    enabled: parent?.container !== undefined && !hidden,
    ...(declaresNoStrategy(parent?.container) && (axis === 'x' || axis === 'y') ? { axis } : {}),
    isFlow: true,
    flowOrder: flow.flowOrder,
    stackOnDrop: drop.stack === true,
    splitOnDrop: drop.split === true,
  });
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
        <ChildRegistryScope registry={registry} ownerId={parentId}>
          <GeometryOwnership.Provider value={geometryOwner}>
            <ParentScope parentId={parentId}>{props.children}</ParentScope>
          </GeometryOwnership.Provider>
        </ChildRegistryScope>
      </LayoutScope>
      {drop.split === true && <DeclarativeSplitPreview parentId={parentId} container={ref} />}
    </div>
  );
}

function DeclarativeSplitPreview({
  parentId,
  container,
}: {
  parentId: NodeId;
  container: RefObject<HTMLDivElement | null>;
}) {
  const { drawSplit } = useDropPreview(parentId, 'layout');
  return drawSplit ? <FlowSplitPreview container={container} split={drawSplit} /> : null;
}
