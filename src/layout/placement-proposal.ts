import type { LayoutEvent, LayoutStrategy, PlacementProposal } from '../layout-types.js';
import type { NodeId } from '../node.js';

/** Groups required holding writes with the operation they make safe. */
export const APPLY_ATOMIC_PLACEMENT = Symbol('applyAtomicPlacement');

/** A move gesture must still be permitted when deferred writes begin. */
export const REQUIRES_UNLOCKED_MOVE = Symbol('requiresUnlockedMove');

export type AtomicPlacementProposals = readonly PlacementProposal[] & {
  [REQUIRES_UNLOCKED_MOVE]?: NodeId;
  [APPLY_ATOMIC_PLACEMENT]?: (write: () => void) => void;
};

/** Marks a proposal that only holds a pane at the extent it already draws. */
export const HOLDS_RENDERED = Symbol('holdsRendered');
export type HoldingProposal = PlacementProposal & { [HOLDS_RENDERED]?: true };

/** Queue placement owners until a seam transaction has restored sizes and hidden its victim. */
export const DEFER_PLACEMENT_OWNERS = Symbol('deferPlacementOwners');
export const REFRESH_PLACEMENT_PATCH = Symbol('refreshPlacementPatch');

export interface DeferredPlacementOptions {
  [DEFER_PLACEMENT_OWNERS]?: (() => void)[];
  [REFRESH_PLACEMENT_PATCH]?: (current: Record<string, unknown>) => Record<string, unknown>;
}

/** A keyboard endpoint is resolved against the handle’s live bounds. */
export const RESIZE_ENDPOINT = Symbol('resizeEndpoint');
export type EndpointResize = LayoutEvent & { [RESIZE_ENDPOINT]?: 'min' | 'max' };

/** Store-free placement proposals that wrappers can replay against trial geometry. */
export const PROPOSE_AFFORDANCE = Symbol('proposeAffordance');
type Dispatch = NonNullable<LayoutStrategy<unknown, string>['dispatchAffordance']>;
export interface PureAffordanceProposals<TState> {
  [PROPOSE_AFFORDANCE]?: (
    input: Pick<
      Parameters<Dispatch>[0],
      'items' | 'options' | 'container' | 'event' | 'affordance'
    > & { state: TState | undefined },
  ) => ReturnType<Dispatch>;
}
