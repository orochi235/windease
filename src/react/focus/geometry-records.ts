import type { NodeId } from '../../index.js';
import type { PagePane } from '../../space.js';
import { composedContains } from '../../view-dom.js';
import { inFocusScope } from './domFocusAdapter.js';
import { type DrawnFrame, sameChildFrame } from './drawn-frame.js';
import type { GeometryOwner, GeometryRegistry } from './useGeometrySource.js';

interface Measurement {
  readonly rect: PagePane;
  readonly element?: Element | undefined;
}

interface Publication {
  readonly parent: NodeId;
  readonly owner?: GeometryOwner | undefined;
  readonly shell: Element;
  readonly measuresFlow?: boolean | undefined;
  readonly frame?: DrawnFrame | undefined;
  readonly drawn: ReadonlySet<string>;
  readonly shown: ReadonlySet<string>;
  readonly unplaced?: readonly NodeId[] | undefined;
  readonly rects: ReadonlyMap<string, readonly Measurement[]>;
}

interface Record {
  readonly publication: Publication;
  readonly element: Element;
  readonly drawn: boolean;
  readonly shown: boolean;
  readonly excluded: boolean;
  readonly rect: PagePane | undefined;
  readonly frame: DrawnFrame | undefined;
}

function sameRect(a: PagePane | undefined, b: PagePane | undefined): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.x === b.x &&
      a.y === b.y &&
      a.z === b.z &&
      a.w === b.w &&
      a.h === b.h &&
      a.collapsed === b.collapsed)
  );
}

const tables = new WeakMap<GeometryRegistry, ReturnType<typeof createRecords>>();

function createRecords(registry: GeometryRegistry) {
  const renderers = new Map<object, Map<string, Record[]>>();
  const panes = new Map<string, Map<object, Record[]>>();
  const resolved = new Map<string, PagePane>();
  const dirty = new Set<string>();
  let scopedChanged = false;

  function external(id: string) {
    const current = registry.rects.get(id);
    return current !== resolved.get(id) ? current : undefined;
  }

  function wins(candidate: Record, best: Record, preferred: GeometryOwner | undefined) {
    const a = candidate.publication;
    const b = best.publication;
    if (a.owner !== b.owner) {
      if (a.owner && a.owner === preferred) return true;
      if (b.owner && b.owner === preferred) return false;
      const rankA = a.owner?.rank() ?? 2;
      const rankB = b.owner?.rank() ?? 2;
      if (rankA !== rankB) return rankA > rankB;
      const owners = registry.views.get(a.parent);
      if (owners && a.parent === b.parent) {
        for (const owner of owners) {
          if (owner === a.owner) return false;
          if (owner === b.owner) return true;
        }
      }
    }
    if (a.shell === b.shell) {
      return !!a.measuresFlow && !b.measuresFlow;
    }
    if (composedContains(b.shell, a.shell)) return false;
    if (composedContains(a.shell, b.shell)) return true;
    return true;
  }

  function select(
    id: string,
    root?: HTMLElement,
    owner?: GeometryOwner,
    origin?: Element,
    modal?: Element,
  ): Record | undefined {
    let best: Record | undefined;
    let score = 0;
    const sources = panes.get(id);
    if (!sources) return undefined;
    for (const copies of sources.values()) {
      // Later measurements from the same renderer win at equal rank.
      for (let i = copies.length - 1; i >= 0; i--) {
        const record = copies[i]!;
        const publication = record.publication;
        if (!record.element.isConnected || publication.owner?.available() === false) continue;
        if (root && !inFocusScope(root, record.element)) continue;
        if (modal && !composedContains(modal, record.element)) continue;
        if (owner && publication.owner !== owner) continue;
        const level =
          (record.rect ? 4 : record.drawn ? 3 : record.shown ? 2 : 1) +
          (origin && composedContains(publication.shell, origin) ? 4 : 0);
        if (
          !best ||
          level > score ||
          (level === score && wins(record, best, registry.owners.get(publication.parent)))
        ) {
          best = record;
          score = level;
        }
      }
    }
    return best;
  }

  return {
    write(renderer: object, publication: Publication | null) {
      const previous = renderers.get(renderer);
      const next = new Map<string, Record[]>();
      if (publication) {
        const { shell, frame, drawn, shown, unplaced, rects } = publication;
        const write = (id: string, excluded = false) => {
          const before = previous?.get(id);
          const measurements = rects.get(id);
          const copies: Record[] = [];
          const writeCopy = (measurement: Measurement | undefined) => {
            const element = measurement?.element ?? shell;
            const old = before?.find((record) => record.element === element);
            const rect = sameRect(old?.rect, measurement?.rect) ? old?.rect : measurement?.rect;
            const record: Record = {
              publication,
              element,
              rect,
              frame: id === publication.parent ? undefined : frame,
              drawn: drawn.has(id),
              shown: shown.has(id),
              excluded,
            };
            scopedChanged ||=
              !old ||
              old.rect !== record.rect ||
              old.drawn !== record.drawn ||
              old.shown !== record.shown ||
              old.excluded !== record.excluded ||
              old.element !== record.element ||
              !sameChildFrame(old.frame, record.frame, id as NodeId, excluded);
            copies.push(record);
          };
          if (measurements?.length) for (const measurement of measurements) writeCopy(measurement);
          else writeCopy(undefined);
          scopedChanged ||=
            before?.length !== copies.length ||
            before.some((record, index) => record.element !== copies[index]?.element);
          next.set(id, copies);
          dirty.add(id);
          let sources = panes.get(id);
          if (!sources) {
            sources = new Map();
            panes.set(id, sources);
          }
          sources.set(renderer, copies);
        };
        for (const id of shown) write(id);
        for (const id of drawn) if (!next.has(id)) write(id);
        for (const id of rects.keys()) if (!next.has(id)) write(id);
        for (const id of unplaced ?? []) if (!next.has(id)) write(id, true);
      }
      if (next.size > 0) renderers.set(renderer, next);
      else renderers.delete(renderer);
      if (!previous) return;
      for (const id of previous.keys()) {
        if (next.has(id)) continue;
        const sources = panes.get(id)!;
        sources.delete(renderer);
        if (sources.size === 0) panes.delete(id);
        dirty.add(id);
        scopedChanged = true;
      }
    },
    lookup(id: NodeId, root?: HTMLElement, modal?: Element) {
      return (modal ? undefined : external(id)) ?? select(id, root, undefined, undefined, modal);
    },
    origin(id: NodeId, owner: GeometryOwner | undefined, element: Element | null) {
      const rect = external(id);
      if (rect || !element) return rect;
      return select(id, undefined, owner, element)?.rect;
    },
    flush() {
      for (const id of dirty) {
        if (external(id)) {
          if (!panes.has(id)) resolved.delete(id);
          continue;
        }
        const record = select(id);
        if (record?.rect) {
          registry.frameRect(id as NodeId, record.rect, record.frame);
          registry.rects.set(id, record.rect);
          resolved.set(id, record.rect);
        } else {
          registry.rects.delete(id);
          resolved.delete(id);
        }
      }
      dirty.clear();
      const changed = scopedChanged;
      scopedChanged = false;
      return changed;
    },
  };
}

export function geometryRecords(registry: GeometryRegistry) {
  let records = tables.get(registry);
  if (!records) {
    records = createRecords(registry);
    tables.set(registry, records);
  }
  return records;
}
