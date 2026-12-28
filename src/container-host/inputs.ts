import type { CollapseDrag } from '../collapse.js';
import { sameCell } from '../layout/same-cell.js';
import { layoutRow } from '../layout-node-adapter.js';
import type { HostPreview } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { sameConfig, snapshotConfig } from '../same-config.js';
import type { ScrollOffset } from '../space.js';
import { notifyNaturalSizeChange } from '../tear.js';
import { trace } from '../trace.js';
import type { View } from '../view.js';
import { createPreviewProjection } from './outcome-preview.js';
import { contextOf, type HostState, inputsChanged, invalidate, republish } from './state.js';

export function writeNatural(
  s: HostState,
  key: string,
  size: { w: number; h: number } | null,
): void {
  const prev = s.natural.get(key);
  if (size === null) {
    if (!prev) return;
    s.natural.delete(key);
    inputsChanged(s);
    notifyNaturalSizeChange(s.store, s.parentId, key);
    return;
  }
  if (prev && Math.abs(prev.w - size.w) < 0.5 && Math.abs(prev.h - size.h) < 0.5) return;
  s.natural.set(key, { w: size.w, h: size.h });
  trace('layout', `natural: ${key} → ${Math.round(size.w)}×${Math.round(size.h)}`);
  inputsChanged(s);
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
  inputsChanged(s);
}

export function setScroll(
  s: HostState,
  next: { x: number; y: number },
  clip?: { w: number; h: number } | null,
): void {
  const moved = s.scroll.x !== next.x || s.scroll.y !== next.y;
  const resized = s.clip?.w !== clip?.w || s.clip?.h !== clip?.h;
  if (!moved && !resized) return;
  if (moved) s.scroll = { x: next.x, y: next.y } as ScrollOffset;
  if (resized) s.clip = clip ? { w: clip.w, h: clip.h } : null;
  const within = clip ? ` in ${Math.round(clip.w)}×${Math.round(clip.h)}` : '';
  trace('layout', `scroll: ${s.parentId} → ${Math.round(next.x)},${Math.round(next.y)}${within}`);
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

export function setPreview(s: HostState, p: HostPreview | null): void {
  const a = s.preview;
  // A host lays out only the outcome, at the cursor; the rest of the request is the outcome's to settle.
  const same =
    (a === null && p === null) ||
    (a !== null &&
      p !== null &&
      a.insertId === p.insertId &&
      a.outcome?.reader === p.outcome?.reader &&
      (p.outcome !== undefined || sameHandDrop(a, p)) &&
      a.cursor.x === p.cursor.x &&
      a.cursor.y === p.cursor.y);
  if (same) return;
  s.preview = p && {
    ...p,
    cursor: { ...p.cursor },
    ...(p.cell ? { cell: { ...p.cell } } : {}),
    ...(p.split
      ? {
          split: {
            ...p.split,
            ...(p.split.config
              ? {
                  config:
                    a?.split?.config && sameConfig(a.split.config, p.split.config)
                      ? a.split.config
                      : snapshotConfig(p.split.config),
                }
              : {}),
          },
        }
      : {}),
  };
  if (!p) {
    s.handTrials = undefined;
    s.shownOutcome = undefined;
  }
  invalidate(s);
}

/** Whether two previews set by hand name the same drop: what the host plans its trial from. */
function sameHandDrop(a: HostPreview, p: HostPreview): boolean {
  return (
    a.insertIndex === p.insertIndex &&
    sameCell(a.cell, p.cell) &&
    a.split?.ontoId === p.split?.ontoId &&
    a.split?.wrapperId === p.split?.wrapperId &&
    a.split?.edge === p.split?.edge &&
    a.split?.axis === p.split?.axis &&
    sameConfig(a.split?.config ?? {}, p.split?.config ?? {})
  );
}

export function setPointer(s: HostState, p: { x: number; y: number } | null): boolean {
  const a = s.pointer;
  if (a === p) return false;
  if (a !== null && p !== null && a.x === p.x && a.y === p.y) return false;
  s.pointer = p && { x: p.x, y: p.y };
  inputsChanged(s);
  return true;
}

export function setDrag(s: HostState, drag: CollapseDrag | null): void {
  s.drag = drag;
  recollapse(s);
}

/** Which drawn preview panes the collapse policy holds, and at what extent. */
export function collapseKey(s: HostState): string {
  const { store, parentId } = s;
  if (!store.collapsePolicy) return '';
  const tree = store.published;
  // Only the extents are compared, so a measurement isn't asked for.
  const ctx = { ...contextOf(s), natural: undefined };
  const row = (
    view: typeof tree | NonNullable<HostState['shownOutcome']>['reader'],
    id: NodeId,
    includeChild = ctx.includeChild,
  ) =>
    layoutRow(view, id, { ...ctx, includeChild }).items.flatMap(({ id, collapse, lock }) =>
      collapse || lock?.resize ? [[id, collapse?.extent, lock?.resize === true]] : [],
    );
  const rows = [row(tree, parentId)];
  // Use the trial the last layout showed, including wrappers the host flattens.
  const outcome = s.shownOutcome;
  if (outcome && s.preview) {
    const { includeChild } = createPreviewProjection(store, outcome, {
      sourceId: s.preview.insertId as NodeId,
      parentId,
      ...(s.includeChild ? { includeChild: s.includeChild } : {}),
    });
    rows.push(row(outcome.reader, parentId, includeChild));
    for (const id of outcome.touched) {
      if (!store.truth.getNode(id) && outcome.reader.getNode(id)?.container) {
        rows.push(row(outcome.reader, id, () => true));
      }
    }
  }
  return JSON.stringify(rows);
}

/** Invalidate when the collapse policy's answers have moved since the last
 *  layout. Cheap to call often: with no policy it does nothing. */
export function recollapse(s: HostState): void {
  if (!s.store.collapsePolicy || s.dirty) return;
  if (collapseKey(s) !== s.collapsed) invalidate(s);
}
