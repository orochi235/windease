import { type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
import type { Node, NodeId } from '../../../index.js';
import { accessibleName } from '../../../index.js';
import { clickRaiseHandler } from '../../affordance-hit.js';
import { useFocusBinding } from '../../focus/FocusProvider.js';
import { useFocusedNode } from '../../hooks.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import { MeasuredContent } from '../../measure.js';
import { registrationKey } from '../../node-registration-key.js';
import type { ChildRegistryAPI } from '../../ParentContext.js';
import { useStore } from '../../Provider.js';
import type { ContainerLayout } from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { AbsoluteWrapper } from './AbsoluteWrapper.js';

export function useImperativeChildren(
  id: NodeId,
  allChildren: readonly Node[],
  layout: ContainerLayout,
  layoutInfo: LayoutInfo,
  placesChildren: boolean,
  renderImperative: ((node: Node) => ReactNode) | undefined,
  buryArmedId: NodeId | null,
): ReactNode {
  const store = useStore();
  const flowLayout = layoutInfo;
  // Raising changes paint depth. Keep the DOM order the panes last committed
  // so focus during a pointer press cannot move the pressed pane's element.
  const imperativeOrder = useRef(new Map<NodeId, number>());
  const renderedImperative = useRef(new Set<number>());
  const mayPlaceImperative = placesChildren && layout.mode === 'placed';
  const flow = layout.mode === 'flow';
  const stableDOMOrder = !flow || flowLayout.flowOrder !== undefined;
  const imperativeChildren = useMemo(() => {
    const rendered = allChildren.filter((node) => !hasJSXOwner(store, node));
    if (!stableDOMOrder) return rendered;
    const seen = imperativeOrder.current;
    return rendered.sort((a, b) => (seen.get(a.id) ?? seen.size) - (seen.get(b.id) ?? seen.size));
  }, [allChildren, store, stableDOMOrder]);
  useLayoutEffect(() => {
    imperativeOrder.current = new Map(imperativeChildren.map((node, index) => [node.id, index]));
  }, [imperativeChildren]);
  useLayoutEffect(() => {
    renderedImperative.current = new Set(
      (flow || mayPlaceImperative) && renderImperative
        ? imperativeChildren
            .filter(
              (node) =>
                renderedImperative.current.has(registrationKey(node)) ||
                layout.placements.has(node.id) ||
                (node.lifecycle.state === 'visible' && (flow || node.hints?.sizing !== undefined)),
            )
            .map(registrationKey)
        : [],
    );
  }, [flow, imperativeChildren, layout.placements, mayPlaceImperative, renderImperative]);
  const focusBinding = useFocusBinding();
  const focusedId = useFocusedNode()?.id;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  return useMemo(() => {
    if (!renderImperative || (!mayPlaceImperative && !flow)) return null;
    const out: ReactNode[] = [];
    for (const node of imperativeChildren) {
      const rect = layout.placements.get(node.id);
      const sizing = node.hints?.sizing;
      const visible = node.lifecycle.state === 'visible';
      const measureUnplaced = !flow && !rect && sizing !== undefined && visible;
      const hidden = flow ? !visible : !rect && !measureUnplaced;
      const key = registrationKey(node);
      if (hidden && !renderedImperative.current.has(key)) continue;
      out.push(
        <AbsoluteWrapper
          key={key}
          rect={rect}
          selfId={node.id}
          parentId={id}
          nodeId={node.id}
          flowOrder={flowLayout.flowOrder?.get(node.id)}
          flowDepth={flowLayout.flowDepth?.get(node.id)}
          previewSource={layoutInfo.previewSourceId === node.id}
          armed={buryArmedId === node.id}
          hidden={hidden}
          measureUnplaced={
            measureUnplaced ? (sizing?.w === 'content' ? 'width' : 'height') : undefined
          }
          clickRaise={clickRaiseHandler(store, id, node.id)}
          name={node.focus ? accessibleName(store.published, node.id) : undefined}
          tabIndex={node.focus ? (rovingId === node.id ? 0 : -1) : undefined}
        >
          <MeasuredContent
            id={node.id}
            lifecycle={store.truth.getNode(node.id)?.lifecycle}
            markContainer={sizing !== undefined}
            widthByContent={sizing?.w === 'content'}
            heightByContent={sizing?.h === 'content'}
            observe={sizing ? flowLayout.observeNatural : undefined}
          >
            {renderImperative(node)}
          </MeasuredContent>
        </AbsoluteWrapper>,
      );
    }
    return out;
  }, [
    renderImperative,
    flow,
    flowLayout,
    mayPlaceImperative,
    imperativeChildren,
    layout.placements,
    layoutInfo.previewSourceId,
    id,
    rovingId,
    buryArmedId,
    store,
  ]);
}

/** Whether this host draws a child: declared in its JSX and not portaled out of it, or drawn
 *  by `renderImperative`. */
export function presetRenders(
  registry: ChildRegistryAPI,
  imperative: ReadonlySet<NodeId>,
): (id: NodeId) => boolean {
  return (id) => registry.drawsHere(id) || imperative.has(id);
}

/** Locally declared children and store-owned panes this host actually draws. */
export function renderedPresetLayout<T extends Pick<ContainerLayout, 'placements' | 'unplaced'>>(
  layout: T,
  renders: (id: NodeId) => boolean,
): T {
  const placements = new Map([...layout.placements].filter(([id]) => renders(id)));
  if (placements.size === layout.placements.size) return layout;
  const unplaced = new Set(layout.unplaced);
  for (const id of layout.placements.keys()) if (!placements.has(id)) unplaced.add(id);
  return { ...layout, placements, unplaced: [...unplaced] };
}

/** A placed preset withholds children the strategy did not return. */
export function presetGeometryLayout<T extends Pick<ContainerLayout, 'unplaced'>>(
  rendered: T,
  unplaced: readonly NodeId[],
  undrawn: readonly NodeId[],
): T {
  if (rendered.unplaced === unplaced && undrawn.length === 0) return rendered;
  return { ...rendered, unplaced: [...new Set([...rendered.unplaced, ...unplaced, ...undrawn])] };
}

export function presetUnplaced(
  layout: ContainerLayout,
  children: readonly Node[],
  hostsLayout: boolean,
): NodeId[] {
  if (!hostsLayout || layout.mode !== 'placed' || !layout.viewport) return layout.unplaced;
  const unplaced = new Set(layout.unplaced);
  for (const { id, lifecycle } of children) {
    if (lifecycle.state === 'visible' && !layout.placements.has(id)) unplaced.add(id);
  }
  return [...unplaced];
}
