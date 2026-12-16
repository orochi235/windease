import { type CollapseDrag, collapseProjection, resolveCollapse } from '../collapse.js';
import { settleInsertOrder } from '../dnd/controlledOrder.js';
import { projectDeparture } from '../drop-departure.js';
import { splitPreviewOptions } from '../layout/split-preview.js';
import {
  getPublishedChildren,
  previewFilterChild,
  projectedInsertOrder,
} from '../layout-node-adapter.js';
import type { LayoutPreview } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { projectWrappedOrder } from '../pinning.js';
import { notifyNaturalSizeChange } from '../tear.js';
import { trace } from '../trace.js';
import type { View } from '../view.js';
import { placementEqual } from './placement.js';
import { type HostState, invalidate, republish } from './state.js';

export function writeNatural(
  s: HostState,
  key: string,
  size: { w: number; h: number } | null,
): void {
  const prev = s.natural.get(key);
  if (size === null) {
    if (!prev) return;
    s.natural.delete(key);
    invalidate(s);
    notifyNaturalSizeChange(s.store, s.parentId, key);
    return;
  }
  if (prev && Math.abs(prev.w - size.w) < 0.5 && Math.abs(prev.h - size.h) < 0.5) return;
  s.natural.set(key, { w: size.w, h: size.h });
  trace('layout', `natural: ${key} → ${Math.round(size.w)}×${Math.round(size.h)}`);
  invalidate(s);
  notifyNaturalSizeChange(s.store, s.parentId, key);
}

export function forgetNatural(s: HostState, key: string): void {
  const release = s.naturalReleases.get(key);
  if (release) {
    s.naturalReleases.delete(key);
    release();
  }
  writeNatural(s, key, null);
}

export function setViewport(s: HostState, v: { w: number; h: number } | null): void {
  if (s.viewport?.w === v?.w && s.viewport?.h === v?.h) return;
  s.viewport = v && { ...v };
  invalidate(s);
}

export function setScroll(s: HostState, next: { x: number; y: number }): void {
  if (s.scroll.x === next.x && s.scroll.y === next.y) return;
  s.scroll = { x: next.x, y: next.y };
  trace('layout', `scroll: ${s.parentId} → ${Math.round(next.x)},${Math.round(next.y)}`);
  republish(s);
}

export function setView(s: HostState, v: View): void {
  if (!(Number.isFinite(v.scale) && v.scale > 0) || !Number.isFinite(v.x + v.y)) {
    trace('layout', `view: ${s.parentId} refused ${v.x},${v.y}@${v.scale}`);
    return;
  }
  const cur = s.view;
  if (cur.x === v.x && cur.y === v.y && cur.scale === v.scale) return;
  s.view = { x: v.x, y: v.y, scale: v.scale };
  trace('layout', `view: ${s.parentId} → ${Math.round(v.x)},${Math.round(v.y)}@${v.scale}`);
  republish(s);
}

export function setPreview(s: HostState, p: LayoutPreview | null): void {
  const a = s.preview;
  const same =
    (a === null && p === null) ||
    (a !== null &&
      p !== null &&
      a.insertId === p.insertId &&
      a.insertIndex === p.insertIndex &&
      (a.insertOrder === p.insertOrder ||
        (a.insertOrder?.length === p.insertOrder?.length &&
          a.insertOrder?.every((id, i) => p.insertOrder?.[i] === id) === true)) &&
      a.reorder === p.reorder &&
      placementEqual({ ...a.insertItem }, { ...p.insertItem }) &&
      a.cursor.x === p.cursor.x &&
      a.cursor.y === p.cursor.y &&
      a.cell?.col === p.cell?.col &&
      a.cell?.row === p.cell?.row &&
      a.cell?.priority === p.cell?.priority &&
      a.cell?.before === p.cell?.before &&
      a.split?.ontoId === p.split?.ontoId &&
      a.split?.edge === p.split?.edge &&
      a.split?.axis === p.split?.axis &&
      placementEqual(a.split?.config ?? {}, p.split?.config ?? {}));
  if (same) return;
  s.preview = p && {
    ...p,
    cursor: { ...p.cursor },
    ...(p.insertOrder ? { insertOrder: [...p.insertOrder] } : {}),
    ...(p.insertItem ? { insertItem: structuredClone(p.insertItem) } : {}),
    ...(p.cell ? { cell: { ...p.cell } } : {}),
    ...(p.split
      ? { split: { ...p.split, ...(p.split.config ? { config: { ...p.split.config } } : {}) } }
      : {}),
  };
  invalidate(s);
}

export function setPointer(s: HostState, p: { x: number; y: number } | null): boolean {
  const a = s.pointer;
  if (a === p) return false;
  if (a !== null && p !== null && a.x === p.x && a.y === p.y) return false;
  s.pointer = p && { x: p.x, y: p.y };
  invalidate(s);
  return true;
}

export function setDrag(s: HostState, drag: CollapseDrag | null): void {
  s.drag = drag;
  recollapse(s);
}

function previewCollapse(s: HostState, preview: LayoutPreview): [NodeId, number][] {
  const { store, parentId, drag } = s;
  const parent = store.getNode(parentId);
  const container = parent?.container;
  const sourceId = preview.insertId as NodeId;
  const source = store.getNodeTruth(sourceId);
  const children = getPublishedChildren(store, parentId);
  if (
    !parent ||
    !container ||
    (source &&
      (source.lifecycle.state !== 'visible' ||
        (!preview.split &&
          s.includeChild &&
          !s.includeChild(previewFilterChild(source, parentId, preview)))))
  )
    return ordinaryCollapse(s);

  const split = preview.split;
  const local = !split && source?.membership?.parentId === parentId;
  const { removed, replacement } = local
    ? { removed: new Set<NodeId>(), replacement: undefined }
    : projectDeparture(store, sourceId, parentId);
  const pinOf = (id: NodeId) => (container.allowsPinning ? store.getPinnedIndex(id) : null);
  const ontoId = split?.ontoId as NodeId | undefined;
  const order =
    split && ontoId !== undefined
      ? projectWrappedOrder(
          children.map(({ id }) => id),
          ontoId,
          removed,
          split.edge === 'start' ||
            store.getAncestorsTruth(sourceId).some(({ id }) => id === ontoId),
          pinOf,
        )
      : settleInsertOrder(
          projectedInsertOrder(children, preview, pinOf, removed),
          sourceId,
          removed,
          pinOf,
        );
  const projectedParent = { ...parent, container: { ...container, childOrder: order } };
  const arriving =
    !split && source?.membership
      ? { ...source, membership: { ...source.membership, parentId } }
      : undefined;
  const resolve = collapseProjection(
    (id) => {
      if (id === parentId) return projectedParent;
      if (arriving?.id === id) return arriving;
      return store.getNode(id);
    },
    removed,
    replacement,
    arriving ? { parent: projectedParent, child: arriving } : undefined,
  );
  const heldChildren: [NodeId, number][] = [];
  for (const id of order) {
    if (id === ontoId) continue;
    const child =
      id === replacement?.group.id
        ? replacement.survivor
        : id === sourceId && arriving
          ? arriving
          : store.getNode(id);
    if (
      child?.lifecycle.state !== 'visible' ||
      (id !== sourceId && s.includeChild?.(child) === false)
    )
      continue;
    const losesChild = child.container?.childOrder.some((id) => removed.has(id));
    const held = resolve({
      store,
      id: child.id,
      parentId,
      ...(drag && !losesChild ? { drag } : {}),
    });
    if (held) heldChildren.push([child.id, held.extent]);
  }
  if (split && ontoId !== undefined) {
    const parent = { strategyId: 'strip', config: splitPreviewOptions(split) };
    for (const [id, splitWith] of [
      [sourceId, ontoId],
      [ontoId, sourceId],
    ] as const) {
      const held = resolveCollapse({ store, id, parentId, parent, splitWith }, removed);
      if (held) heldChildren.push([id, held.extent]);
    }
  }
  return heldChildren;
}

function ordinaryCollapse(s: HostState): [NodeId, number][] {
  const { store, parentId, drag } = s;
  const heldChildren: [NodeId, number][] = [];
  for (const child of getPublishedChildren(store, parentId)) {
    if (child.lifecycle.state !== 'visible' || s.includeChild?.(child) === false) continue;
    const held = resolveCollapse({ store, id: child.id, parentId, ...(drag ? { drag } : {}) });
    if (held) heldChildren.push([child.id, held.extent]);
  }
  return heldChildren;
}

/** Which projected children the collapse policy holds, and at what extent. */
export function collapseKey(s: HostState): string {
  if (!s.store.collapsePolicy) return '';
  return JSON.stringify(s.preview ? previewCollapse(s, s.preview) : ordinaryCollapse(s));
}

/** Invalidate when the collapse policy's answers have moved since the last
 *  layout. Cheap to call often: with no policy it does nothing. */
export function recollapse(s: HostState): void {
  if (!s.store.collapsePolicy || s.dirty) return;
  if (collapseKey(s) !== s.collapsed) invalidate(s);
}
