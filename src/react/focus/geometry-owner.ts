import type { NodeId } from '../../index.js';
import type { DrawnFrame } from './drawn-frame.js';
import type {
  GeometryOwner,
  GeometryRank,
  GeometryRegistry,
  GeometryShare,
} from './useGeometrySource.js';

const enclosingOwners = new WeakMap<GeometryOwner, GeometryOwner>();

export function enclosingGeometryOwner(owner: GeometryOwner): GeometryOwner | undefined {
  return enclosingOwners.get(owner);
}

const NO_FRAMES = new Map<NodeId, readonly DrawnFrame[]>();

/** Keep the preferred view and the other eligible sources for its panes. */
export function updateGeometryViews(
  registry: GeometryRegistry,
  owner: GeometryOwner,
  eligible: boolean,
  newest = false,
): void {
  const { nodeId } = owner;
  let views = registry.views.get(nodeId);
  if (eligible) {
    if (!views) {
      views = new Set();
      registry.views.set(nodeId, views);
    }
    if (newest) views.delete(owner);
    views.add(owner);
  } else views?.delete(owner);
  if (!views?.size) registry.views.delete(nodeId);
  let preferred: GeometryOwner | undefined;
  let rank = -1;
  for (const source of views ?? []) {
    if (!source.available()) continue;
    const candidate = source.rank();
    if (candidate >= rank) {
      rank = candidate;
      preferred = source;
    }
  }
  if (preferred) registry.owners.set(nodeId, preferred);
  else registry.owners.delete(nodeId);
}

/**
 * The record every renderer of `nodeId` nested in one view reports to. They
 * describe the same children, so eligibility is decided from all their shares
 * at once: a pane one of them draws is placed, whatever another leaves out.
 */
export function createGeometryOwner(
  nodeId: NodeId,
  registry: GeometryRegistry | null,
  enclosing: GeometryOwner | null,
): GeometryOwner {
  const shares = new Map<object, GeometryShare>();
  let written: readonly NodeId[] | undefined;

  const rank = (): GeometryRank => {
    let expectsFlow = false;
    let measuredFlow = false;
    let excludes = false;
    for (const { drawn, unplaced, flow } of shares.values()) {
      if (drawn.size > 0) return 2;
      expectsFlow ||= flow === 'expected';
      measuredFlow ||= flow === 'measured';
      excludes ||= !!unplaced?.length;
    }
    if (expectsFlow && !measuredFlow) return 2;
    return excludes ? 1 : 0;
  };

  const exclusions = () => {
    let frames: Map<NodeId, DrawnFrame[]> | undefined;
    for (const { unplaced, frame } of shares.values()) {
      if (!unplaced?.length) continue;
      frames ??= new Map();
      for (const id of unplaced) {
        const sources = frames.get(id);
        if (!sources) frames.set(id, frame ? [frame] : []);
        else if (frame) sources.push(frame);
      }
    }
    if (!frames) return;
    for (const { shown } of shares.values()) {
      for (const id of frames.keys()) if (shown.has(id)) frames.delete(id);
    }
    return frames;
  };

  const draws = (id: string) => {
    for (const share of shares.values()) if (share.drawn.has(id)) return true;
    return false;
  };
  const owner: GeometryOwner = {
    nodeId,
    registry,
    owns: () => registry?.owners.get(nodeId) === owner && owner.available(),
    available: () =>
      registry?.views.get(nodeId)?.has(owner) === true && enclosing?.available() !== false,
    draws,
    shows(id) {
      for (const share of shares.values()) if (share.shown.has(id)) return true;
      return false;
    },
    supplies(id) {
      const preferred = registry?.owners.get(nodeId);
      if (!owner.available()) return false;
      if (preferred === owner && draws(id)) return true;
      if (preferred?.available() && preferred.draws(id)) return false;
      let best: GeometryOwner | undefined;
      let rank = -1;
      for (const candidate of registry?.views.get(nodeId) ?? []) {
        if (!candidate.draws(id) || !candidate.available()) continue;
        const score = candidate.rank();
        if (score >= rank) {
          rank = score;
          best = candidate;
        }
      }
      // An unmeasured or boxless child follows the preferred view.
      return best ? best === owner : preferred === owner;
    },
    rank,
    share(renderer, share) {
      const before = rank();
      if (share) shares.set(renderer, share);
      else shares.delete(renderer);
      return rank() !== before;
    },
    publishExclusions() {
      if (!registry) return false;
      const live = registry.unplaced.get(nodeId);
      const owns = owner.owns();
      const frames = owns ? exclusions() : undefined;
      const views = registry.views.get(nodeId);
      if (frames && views && views.size > 1) {
        for (const id of frames.keys()) {
          for (const candidate of views) {
            if (candidate === owner || !candidate.shows(id) || !candidate.available()) continue;
            frames.delete(id);
            break;
          }
        }
      }
      if (frames?.size) {
        const next = [...frames.keys()];
        const changed = registry.frameExclusions(nodeId, frames);
        if (
          live &&
          live === written &&
          live.length === next.length &&
          live.every((id, index) => id === next[index])
        )
          return changed;
        written = next;
        registry.unplaced.set(nodeId, next);
        return true;
      }
      const withdraws = live !== undefined && (owns || live === written);
      written = undefined;
      if (withdraws) {
        registry.unplaced.delete(nodeId);
        registry.frameExclusions(nodeId, NO_FRAMES);
      }
      return withdraws;
    },
  };
  if (enclosing) enclosingOwners.set(owner, enclosing);
  return owner;
}
