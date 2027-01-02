import type { CollapseDrag } from '../collapse.js';
import {
  dropNotedNaturalSizes,
  hostMeasurementChanged,
  nestedHostChanged,
} from '../focus/strategy-visibility.js';
import { sameCell } from '../layout/same-cell.js';
import {
  layoutRow,
  limitsReadViewport,
  type RecordNestedAdmission,
} from '../layout-node-adapter.js';
import type { HostPreview, LayoutItem } from '../layout-types.js';
import { asNodeId, type LifecycleCap, type NodeId } from '../node.js';
import { sameConfig, snapshotConfig } from '../same-config.js';
import type { LayoutPoint, ScrollOffset } from '../space.js';
import { coreOf } from '../store/core.js';
import { registrationPending, whenTransactionSettles } from '../store/transaction.js';
import { notifyNaturalSizeChange } from '../tear.js';
import { trace } from '../trace.js';
import type { View } from '../view.js';
import { createPreviewProjection } from './outcome-preview.js';
import {
  contextOf,
  type HostState,
  inputsChanged,
  invalidate,
  NaturalMeasurement,
  recordNestedAdmissions,
  republish,
} from './state.js';

function naturalChanged(s: HostState, key: string): void {
  inputsChanged(s);
  if (s.destroyed) return;
  dropNotedNaturalSizes(s.store, s.parentId);
  notifyNaturalSizeChange(s.store, s.parentId, key);
  nestedHostChanged(s.store, s.parentId);
}

export function writeNatural(
  s: HostState,
  key: string,
  size: { w: number; h: number } | null,
  owner: LifecycleCap | undefined = s.store.truth.getNode(asNodeId(key))?.lifecycle,
): void {
  const prev = s.natural.stored(key);
  if (size === null && !prev) return;
  const reporting =
    owner !== undefined && owner !== prev?.owner ? s.store.truth.getNode(asNodeId(key)) : undefined;
  const replaced = reporting !== undefined && registrationPending(s.store, reporting);
  if (replaced) {
    let restored = false;
    const generation = s.natural.generation;
    coreOf(s.store).journal.note(s.natural, key, () => {
      if (s.natural.generation !== generation) return;
      if (prev) s.natural.set(key, prev);
      else s.natural.delete(key, owner);
      s.inputs = {};
      restored = true;
    });
    whenTransactionSettles(s.store, (stood) => {
      if (!stood && restored && !s.destroyed) naturalChanged(s, key);
    });
  }
  if (size === null) {
    s.natural.delete(key, owner);
    naturalChanged(s, key);
    return;
  }
  const sameSize = prev && Math.abs(prev.w - size.w) < 0.5 && Math.abs(prev.h - size.h) < 0.5;
  if (sameSize && !replaced && owner === prev.owner) {
    prev.reported(owner);
    return;
  }
  const measurement = new NaturalMeasurement(
    sameSize ? prev.w : size.w,
    sameSize ? prev.h : size.h,
  );
  if (owner) measurement.reported(owner);
  s.natural.set(key, measurement);
  trace('layout', `natural: ${key} → ${Math.round(size.w)}×${Math.round(size.h)}`);
  naturalChanged(s, key);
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
  const measurementChanged = (s.viewport === null) !== (v === null);
  s.viewport = v && { ...v };
  inputsChanged(s);
  if (s.destroyed) return; // Attaching publishes the seeded viewport with the new host.
  // Told after this host's own readers: a watcher moving onto it would otherwise hear twice.
  const defaultChanged = measurementChanged && hostMeasurementChanged(s.store, s.parentId);
  if (defaultChanged) {
    const core = coreOf(s.store);
    if (!core.trial) core.publisher.layoutInputsChanged(s.parentId);
  }
  if (defaultChanged || limitsReadViewport(s.store.truth, s.parentId))
    nestedHostChanged(s.store, s.parentId);
}

function viewGeometryChanged(s: HostState): void {
  if (s.preview && (s.previewReadsVisible || (s.cache?.isPreview && s.cache.sticky?.size)))
    invalidate(s);
  else republish(s);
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
  viewGeometryChanged(s);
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
  viewGeometryChanged(s);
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
    s.handTrial = undefined;
    s.handPreflightCurrent = undefined;
    s.attemptedOutcome = undefined;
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

export function setPointer(s: HostState, p: LayoutPoint | null): boolean {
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
  // Hosts hear of a drag one at a time, so one above may have looked before this one had it.
  if (s.store.collapsePolicy) {
    const core = coreOf(s.store);
    if (!core.trial) core.publisher.layoutInputsChanged(s.parentId);
    nestedHostChanged(s.store, s.parentId);
  }
}

/** What a row's items hold that other containers decide: the extent the collapse policy keeps a
 *  pane at, and the size limits and resize lock its own children put on it. */
export function rowKey(items: readonly LayoutItem[]): unknown[] {
  return items.flatMap(({ id, collapse, lock, hints }) => {
    const resize = lock?.resize === true;
    if (!collapse && !resize && !hints?.minSize && !hints?.maxSize) return [];
    return [[id, collapse?.extent, resize, hints?.minSize, hints?.maxSize]];
  });
}

/** `rowKey` of the live row and every projected row the last layout attempted. */
export function projectedRows(s: HostState, recordNestedAdmission?: RecordNestedAdmission): string {
  const { store, parentId } = s;
  const tree = store.published;
  // Only the extents are compared, so a measurement isn't asked for.
  const ctx = { ...contextOf(s), natural: undefined };
  const row = (
    view: typeof tree | NonNullable<HostState['attemptedOutcome']>['reader'],
    id: NodeId,
    includeChild = ctx.includeChild,
  ) => rowKey(layoutRow(view, id, { ...ctx, includeChild }).items);
  const rows = [rowKey(layoutRow(tree, parentId, ctx, { recordNestedAdmission }).items)];
  // Use the trial the last layout attempted, including wrappers the host flattens.
  const outcome = s.attemptedOutcome;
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
  if (s.store.collapsePolicy) recheck(s);
}

/** Invalidate when what other containers put on the row has moved since the last layout. */
export function recheck(s: HostState): void {
  if (!s.cache || s.dirty) return;
  const laidOut = typeof s.laidOut === 'function' ? s.laidOut() : s.laidOut;
  if (laidOut === undefined) {
    // A preview laid out with no policy keeps no row to compare.
    if (s.attemptedOutcome) invalidate(s);
  } else if (projectedRows(s, recordNestedAdmissions(s)) !== laidOut) {
    // The live affordance layout was computed from the same older row inputs.
    inputsChanged(s);
  }
}
