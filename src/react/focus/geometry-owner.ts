import type { DrawnFrame } from './drawn-frame.js';
import type { NodeId } from '../../index.js';
import type {
  GeometryOwner,
  GeometryRank,
  GeometryRegistry,
  GeometryShare,
} from './useGeometrySource.js';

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
    if (!views) registry.views.set(nodeId, (views = new Set()));
    if (newest) views.delete(owner);
    views.add(owner);
  } else views?.delete(owner);
  if (!views?.size) registry.views.delete(nodeId);
  const prior = registry.owners.get(nodeId);
  if (prior === owner && eligible && owner.available() && !newest) return;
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

  const exclusions = (): NodeId[] => {
    const ids = new Set<NodeId>();
    for (const { unplaced } of shares.values()) for (const id of unplaced ?? []) ids.add(id);
    if (ids.size === 0) return [];
    for (const { drawn } of shares.values()) {
      for (const id of ids) if (drawn.has(id)) ids.delete(id);
    }
    return [...ids];
  };

  const draws = (id: string) => {
    for (const share of shares.values()) if (share.drawn.has(id)) return true;
    return false;
  };
  const owner: GeometryOwner = {
    nodeId,
    registry,
    owns: () => registry?.owners.get(nodeId) === owner && owner.available(),
    available: () => registry?.views.get(nodeId)?.has(owner) === true && enclosing?.supplies(nodeId) !== false,
    draws,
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
      const next = owns ? exclusions().filter((id) => {
        for (const candidate of registry.views.get(nodeId) ?? []) {
          if (candidate !== owner && candidate.draws(id) && candidate.available()) return false;
        }
        return true;
      }) : [];
      if (next.length > 0) {
        const frames = new Map<NodeId, DrawnFrame[]>();
        for (const id of next) {
          for (const share of shares.values()) {
            if (!share.frame || !share.unplaced?.includes(id)) continue;
            const sources = frames.get(id);
            if (sources) sources.push(share.frame);
            else frames.set(id, [share.frame]);
          }
        }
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
        registry.frameExclusions(nodeId, new Map());
      }
      return withdraws;
    },
  };
  return owner;
}
