import type { CollapseDrag } from '../collapse.js';
import { previewCollapseItems, projectContainerChildren } from '../layout-node-adapter.js';
import { outcomeTree, publishedTree } from '../layout-tree.js';
import type { LayoutPreview } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { sameConfig, snapshotConfig } from '../same-config.js';
import { SPLIT_STRATEGY_ID } from '../store/index.js';
import { notifyNaturalSizeChange } from '../tear.js';
import { trace } from '../trace.js';
import type { View } from '../view.js';
import { placementEqual } from './placement.js';
import {
  type HostState,
  incomingLayoutItem,
  invalidate,
  previewOutcomeOf,
  republish,
} from './state.js';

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
  s.view = Object.freeze({ x: v.x, y: v.y, scale: v.scale });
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
      a.outcome?.reader === p.outcome?.reader &&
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
      a.split?.wrapperId === p.split?.wrapperId &&
      a.split?.edge === p.split?.edge &&
      a.split?.axis === p.split?.axis &&
      sameConfig(a.split?.config ?? {}, p.split?.config ?? {}));
  if (same) return;
  s.preview = p && {
    ...p,
    cursor: { ...p.cursor },
    ...(p.insertOrder ? { insertOrder: [...p.insertOrder] } : {}),
    ...(p.insertItem ? { insertItem: structuredClone(p.insertItem) } : {}),
    ...(p.cell ? { cell: { ...p.cell } } : {}),
    ...(p.split
      ? {
          split: {
            ...p.split,
            ...(p.split.config ? { config: snapshotConfig(p.split.config) } : {}),
          },
        }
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

/** Which drawn preview panes the collapse policy holds, and at what extent. */
export function collapseKey(s: HostState): string {
  const { store, parentId, preview, includeChild, drag } = s;
  if (!store.collapsePolicy) return '';
  const tree = publishedTree(store);
  const base = projectContainerChildren(
    tree,
    parentId,
    undefined,
    drag ?? undefined,
    includeChild,
  ).items;
  const outcome = previewOutcomeOf(s);
  const proposed = outcome
    ? projectContainerChildren(
        outcomeTree(store, outcome.reader),
        parentId,
        undefined,
        drag ?? undefined,
        includeChild,
      ).items
    : preview &&
      previewCollapseItems(
        tree,
        parentId,
        preview,
        drag ?? undefined,
        includeChild,
        s.registry.has(SPLIT_STRATEGY_ID),
        () => incomingLayoutItem(s, preview.insertId as NodeId),
      );
  return JSON.stringify(
    [base, proposed ?? []].map((items) =>
      items.flatMap(({ id, collapse }) => (collapse ? [[id, collapse.extent]] : [])),
    ),
  );
}

/** Invalidate when the collapse policy's answers have moved since the last
 *  layout. Cheap to call often: with no policy it does nothing. */
export function recollapse(s: HostState): void {
  if (!s.store.collapsePolicy || s.dirty) return;
  if (collapseKey(s) !== s.collapsed) invalidate(s);
}
