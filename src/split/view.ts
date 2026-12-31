import { arrangementOf } from '../focus/arrangement.js';
import {
  type AttachedHost,
  focusHost,
  focusHosts,
  focusLayoutInputs,
  layoutAdmission,
} from '../focus/strategy-visibility.js';
import type { Node, NodeId } from '../node.js';
import type { SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { type StrictView, viewHost } from './limits.js';
import { type LaidRow, layOutRow } from './row.js';

export function splitArrangement(store: Store, parent: Node, view?: StrictView) {
  return arrangementOf(
    store.truth,
    parent,
    parent.container?.config,
    undefined,
    viewHost(view, parent.id),
  );
}

/** Read the target's holder at the renderer's viewport, when it has one. */
export function holderLayout(
  store: Store,
  id: NodeId,
  strict: SplitStrict | undefined,
  view?: StrictView,
): LaidRow | undefined {
  const holder = store.truth.getParent(id);
  if (!holder) return undefined;
  const inputs = focusLayoutInputs(store, holder, undefined, viewHost(view, holder.id));
  if (!inputs.viewport || !inputs.strategy) return undefined;
  return layOutRow(
    store,
    holder,
    inputs.viewport,
    strict ?? { size: inputs.viewport },
    new Map(),
    { ...inputs, strategy: inputs.strategy },
    true,
    view,
  );
}

/** Choose the rendering whose placement the split is meant to preserve. */
export function judgingView(
  store: Store,
  id: NodeId,
  strict?: SplitStrict,
): StrictView | undefined {
  const parent = store.truth.getParent(id);
  const target = store.truth.getNode(id);
  if (!parent?.container || !target) return undefined;
  const parentId = parent.id;
  const strategy = parent.container.strategyId;
  const admits = (host: AttachedHost) =>
    (parent.hints?.render === 'flow' || host.registry.has(strategy)) &&
    layoutAdmission(store, host.includeChild)(target);
  const preferred = focusHost(store, parentId);
  let latest: StrictView | undefined;
  let measured: StrictView | undefined;
  let drawn: StrictView | undefined;
  for (const host of focusHosts(store, parentId)) {
    if (!admits(host)) continue;
    const view = { parentId, host };
    const row = holderLayout(store, id, strict, view);
    if (row?.layout.placements.has(id)) {
      if (host === preferred) return view;
      drawn = view;
    }
    latest = view;
    if (row || focusLayoutInputs(store, parent, undefined, host).viewport) measured = view;
  }
  return drawn ?? measured ?? latest ?? (preferred && { parentId, host: preferred });
}
