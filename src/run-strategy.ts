import type { CollapseDrag } from './collapse.js';
import { runPreview } from './container-host/outcome-preview.js';
import { DropTrials } from './dnd/DragEngine/accept/outcomes.js';
import { focusHost, headlessIncludes, noteHeadlessStrategy } from './focus/strategy-visibility.js';
import { machineIdentity } from './fsm.js';
import { guardChildFilter, runStrategyWithOptions } from './layout-node-adapter.js';
import type {
  HostPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import type { LayoutPoint } from './space.js';
import type { Store } from './store/index.js';
import { installedStrategy } from './store/installation.js';

/**
 * Run a LayoutStrategy against the visible children of `parentId`.
 * Returns a LayoutResult keyed by NodeId. State is opaque to this helper;
 * callers manage it (typically via a per-container state slot).
 *
 * `natural` carries measured content extents keyed by child id, and reaches
 * only children that asked for them via `hints.sizing`. Supplying nothing is
 * the headless path and behaves as it did before content sizing existed.
 *
 * `drag` describes a drag in flight to the store's collapse policy, which the
 * store cannot know about by itself.
 *
 * A `preview` lays out the tree its drop leaves, as a `ContainerHost` does:
 * from the drag's trial, or for one set by hand, a trial run here without
 * asking accept policies. That layout reads the container's state from the
 * trial, not `state`. `registry`, over the store's own, lays out a container
 * the drop creates, such as a split's new strip. The supplied root strategy
 * can also draw a new wrapper with the same strategy ID when the registry has
 * no entry for it. The registry names the strategies of existing containers
 * inside, for the resize locks they hand up.
 */
export function runStrategyForContainer<TState>(
  store: Store,
  parentId: NodeId,
  viewport: Size,
  strategy: LayoutStrategy<TState, string, unknown>,
  state: TState,
  preview?: HostPreview,
  natural?: ReadonlyMap<string, Size>,
  pointer?: LayoutPoint,
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
  supplied?: StrategyRegistry,
): LayoutResult<NodeId, unknown> {
  const tree = store.published;
  const parent = tree.getNode(parentId);
  if (parent?.container && parent.hints?.render === 'flow')
    return { placements: new Map(), affordances: [] };

  const hosted = focusHost(store, parentId)?.registry;
  const stored = store.strategies;
  const registry =
    supplied && hosted && supplied !== hosted
      ? new Map([...hosted, ...supplied])
      : (supplied ?? hosted ?? stored);
  const live = store.truth.getNode(parentId);
  const erased = strategy as LayoutStrategy<unknown, string, unknown>;
  const filter = guardChildFilter(store, includeChild, (node) =>
    headlessIncludes(store, parentId, node),
  );
  if (preview && parent?.container) {
    const strategies =
      stored && stored !== registry
        ? new Map([...stored, ...(registry ?? [])])
        : (registry ?? new Map());
    const run = runPreview(
      store,
      parentId,
      preview,
      {
        viewport,
        registry: strategies,
        root: {
          id: parentId,
          strategyId: parent.container.strategyId,
          strategy: erased,
          inputs: {
            viewport,
            state,
            storedState: parent.container.state,
            natural,
            includeChild: filter,
            pointer,
            drag,
            registry,
          },
        },
        ...(natural ? { natural } : {}),
        ...(filter ? { includeChild: filter } : {}),
        ...(drag ? { drag } : {}),
        ...(pointer ? { pointer } : {}),
      },
      () => new DropTrials(store),
    );
    if (run) return run.result;
  }
  // Note only a layout drawn from the resting tree, which a preview that falls
  // back draws too. The layout itself reads the note, and one that throws drew nothing.
  const note =
    parent?.container &&
    live?.container?.strategyId === parent.container.strategyId &&
    installedStrategy(live.container) === installedStrategy(parent.container) &&
    machineIdentity(live.lifecycle) === machineIdentity(parent.lifecycle)
      ? noteHeadlessStrategy(
          store,
          live,
          erased,
          {
            viewport,
            state,
            storedState: parent.container.state,
            natural,
            includeChild: filter,
            filterSource: includeChild,
            pointer,
            drag,
            registry,
          },
          'after-draw',
          tree,
        )
      : undefined;
  let result: LayoutResult<NodeId, unknown>;
  try {
    result = runStrategyWithOptions(
      tree,
      parentId,
      viewport,
      strategy,
      state,
      strategyOptions(parent?.container?.config),
      { natural, drag, includeChild: filter, pointer, registry },
    );
  } catch (error) {
    note?.restore();
    throw error;
  }
  note?.publish();
  return result;
}
