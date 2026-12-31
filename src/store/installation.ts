/**
 * Which registration of a container, and which of its strategies, a caller captured. The layout
 * strategies reach this through the drag log, so it imports types only: a value import from here
 * into the store or focus modules closes a cycle that builds a strategy before its module has run.
 */
import type { ContainerCap, LifecycleCap, Node, NodeId } from '../node.js';
import type { Store } from './store.js';

export const containerInstallations = new WeakMap<LifecycleCap, object>();
export const strategyInstallations = new WeakMap<LifecycleCap, object>();

// Container records are spread to update config, state, order, and publication. The
// installation travels with those copies, and changes only when the strategy is installed.
const STRATEGY_INSTALLATION = Symbol('strategyInstallation');
type Installed = ContainerCap & { [STRATEGY_INSTALLATION]?: object };

export function installedStrategy(container: Installed): object | undefined {
  return container[STRATEGY_INSTALLATION];
}

export function withInstalledStrategy(container: ContainerCap, installation: object): Installed {
  return { ...container, [STRATEGY_INSTALLATION]: installation };
}

/** Capture even a container that is about to be registered. */
export function captureContainerInstallation(
  store: Store,
  { id, lifecycle, container }: Node,
): () => boolean {
  const installation = containerInstallations.get(lifecycle);
  const strategy = strategyInstallations.get(lifecycle);
  return () => {
    const live = store.truth.getNode(id);
    return (
      container !== undefined &&
      live?.lifecycle === lifecycle &&
      lifecycle.state !== 'destroyed' &&
      live.container !== undefined &&
      containerInstallations.get(lifecycle) === installation &&
      strategyInstallations.get(lifecycle) === strategy
    );
  };
}

/** The objects that identify one registration of a container and its strategy. */
export function strategyInstallation(
  lifecycle: LifecycleCap,
): readonly [LifecycleCap, object | undefined, object | undefined] {
  return [lifecycle, containerInstallations.get(lifecycle), strategyInstallations.get(lifecycle)];
}

/** Check whether a planned strategy operation still belongs to its installation. */
export function captureContainerStrategy(store: Store, id: NodeId): () => boolean {
  const node = store.truth.getNode(id);
  if (!node?.container || node.lifecycle.state === 'destroyed' || node.hints?.render === 'flow')
    return () => false;
  const { lifecycle, container } = node;
  const installation = containerInstallations.get(lifecycle);
  const strategy = strategyInstallations.get(lifecycle);
  return () => {
    const current = store.truth.getNode(id);
    return (
      current?.lifecycle === lifecycle &&
      lifecycle.state !== 'destroyed' &&
      current.hints?.render !== 'flow' &&
      current.container?.strategyId === container.strategyId &&
      containerInstallations.get(lifecycle) === installation &&
      strategyInstallations.get(lifecycle) === strategy
    );
  };
}
