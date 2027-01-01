import { type ReactNode, useRef } from 'react';
import type { ChildSort } from '../../../child-sort.js';
import type { FitMode, Node, NodeHints, NodeId, View } from '../../../index.js';
import { createNode, InvariantViolationError, reconcileContainerState } from '../../../index.js';
import { assertPlacementProp } from '../../../reconcile.js';
import { FLOW_STRATEGY_ID } from '../../../store/options.js';
import { useLayoutContext } from '../../LayoutContext.js';
import { useParentId } from '../../ParentContext.js';
import { useStore } from '../../Provider.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import { FinishBindingTeardowns, useNodeBinding } from '../../useNodeBinding.js';
import { defined } from '../defined.js';
import { useMeasure, usePresetStrategy } from '../layout-hooks.js';
import type { AffordanceHostProps, CommonBindingProps, PresentationalProps } from '../props.js';
import {
  lifecycleFor,
  reconcilePresetConfig,
  reconcileStrategy,
  useContainerDeclarationTarget,
  useForceRerenderOnLockChange,
  usePresetReconciler,
} from '../reconcile.js';
import { ZoneShell } from './ZoneShell.js';

interface ZoneOptions extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  /** Config for this zone's strategy. Reconciled against what the last render
   *  declared: a changed key is applied and a dropped one deleted, while a key
   *  a gesture wrote — a stack's `activeId` — is left alone. */
  config?: unknown;
  /** Allow children to pin their order slots. Defaults to true. */
  allowsPinning?: boolean;
  /** Remove an emptied nested zone after its last child leaves. */
  autoPrune?: boolean;
  /** Collapse a nested zone into its remaining child after a removal. */
  autoUnsplit?: boolean;
  viewport?: { w: number; h: number };
  /** Pan and zoom the laid-out box — the `<Container view>` contract. */
  view?: View;
  /** Scale the designed `viewport` to fit the space the zone is shown in —
   *  the `<Container fit>` contract. Overrides `view`. */
  fit?: FitMode;
  /** Let the `fit` frame show what the fitted box puts outside it — the
   *  `<Container unclipped>` contract. */
  unclipped?: boolean;
  state?: unknown;
  sort?: ChildSort;
  /**
   * Settle animation duration in ms for children moving between
   * strategy-computed placements. Default 150. Set to 0 to disable.
   */
  settleMs?: number;
  /**
   * Optional renderer for children that exist in the store but were NOT
   * declared as JSX siblings (i.e. added imperatively via
   * `store.registerNode`). Receives the node; the returned ReactNode is
   * wrapped in a box the zone draws. Where a strategy places the children,
   * the box is absolutely positioned at the strategy-computed rect. In CSS
   * flow it is an ordinary child of the zone's element, sized and arranged
   * by your CSS. When omitted, imperative-only children render no DOM, though
   * a strategy still gives them a slot.
   */
  renderImperative?: (node: Node) => ReactNode;
  /**
   * Overrides the `kind` label, which drives the wrapper class and
   * `ChromeMap` dispatch — pass `kind="group"` for the old removed group preset.
   */
  kind?: string;
}

/** Props for {@link Zone}. CSS flow can omit the strategy. */
export type ZoneProps = ZoneOptions &
  ({ strategyId: string } | { hints: NodeHints & { render: 'flow' }; strategyId?: string });

/**
 * A container preset: runs a layout strategy over its children and places
 * them. Used without `parentId` it is a root; given one it nests, which is how
 * a group is expressed (`<Zone parentId kind="group">`) — there is no separate
 * Group component.
 * @group Components
 */
export function Zone({ fit, ...props }: ZoneProps) {
  const registry = useOptionalStrategyRegistry();
  // The config this component last declared. The factory writes the first one,
  // so the reconcile below sees a change only when the prop itself moves.
  const declaredConfig = useRef<unknown>(props.config ?? {});
  const policies = {
    allowsPinning: props.allowsPinning,
    autoPrune: props.autoPrune,
    autoUnsplit: props.autoUnsplit,
  };
  const declaredPolicies = useRef<typeof policies | undefined>(policies);
  const changedContainer = useContainerDeclarationTarget();
  const declaredStrategy = useRef<string | undefined>(props.strategyId ?? FLOW_STRATEGY_ID);
  const declaredKind = useRef(props.kind ?? 'zone');
  const validateStrategy = (id: NodeId) => {
    if (!props.strategyId && props.hints?.render !== 'flow') {
      throw new Error(`windease: <Zone id="${id}"> requires a strategyId prop.`);
    }
  };
  const { reconcile, reconcileLock } = usePresetReconciler(props);
  const { id, elementRef } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      pinned: props.pinned,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'zone',
    lifecycle: lifecycleFor(props.hidden),
    reconcileLock,
    factory: (id, parentId) => {
      validateStrategy(id);
      const input = {
        id,
        kind: props.kind ?? 'zone',
        container: {
          strategyId: props.strategyId ?? FLOW_STRATEGY_ID,
          config: props.config ?? {},
          // The reconcile below waits out an arrange lock declared by this same mount.
          state: props.state,
          ...defined(policies),
        },
        meta: props.meta,
        hints: props.hints,
        lock: props.lock,
        order: props.order,
      };
      return parentId === null
        ? createNode(input)
        : createNode({ ...input, parentId, placement: props.placement });
    },
    reconcile: (store, id) => {
      validateStrategy(id);
      reconcile(store, id);
      const kind = props.kind ?? 'zone';
      if (kind !== declaredKind.current) {
        store.setKind(id, kind);
        declaredKind.current = kind;
      }
      const live = store.truth.getNode(id);
      if (live?.container && changedContainer(live)) {
        declaredStrategy.current = undefined;
        declaredConfig.current = undefined;
        declaredPolicies.current = undefined;
      }
      declaredStrategy.current = reconcileStrategy(
        store,
        id,
        props.strategyId ?? FLOW_STRATEGY_ID,
        declaredStrategy.current,
      );
      if (props.state !== undefined) reconcileContainerState(store, id, props.state);
      declaredConfig.current = reconcilePresetConfig(
        store,
        id,
        props.config ?? {},
        declaredConfig.current,
        registry,
      );
      const previous = declaredPolicies.current;
      const changed =
        previous?.allowsPinning !== policies.allowsPinning ||
        previous?.autoPrune !== policies.autoPrune ||
        previous?.autoUnsplit !== policies.autoUnsplit;
      if (changed && !store.truth.isLocked(id, 'arrange')) {
        // Recorded first and written together: a listener may lock this zone, or render it.
        declaredPolicies.current = policies;
        store.transact(() => {
          if (previous?.allowsPinning !== policies.allowsPinning) {
            store.setAllowsPinning(id, policies.allowsPinning ?? true);
          }
          if (previous?.autoPrune !== policies.autoPrune) {
            store.setAutoPrune(id, policies.autoPrune ?? false);
          }
          if (previous?.autoUnsplit !== policies.autoUnsplit) {
            store.setAutoUnsplit(id, policies.autoUnsplit ?? false);
          }
        });
      }
    },
  });

  // Validated on every render, so a placement declared late fails as it does on mount.
  assertPlacementProp(id, props.placement);
  const contextParent = useParentId();
  if (props.placement !== undefined && (props.parentId ?? contextParent) == null) {
    throw new InvariantViolationError(
      'root-placement',
      `createNode: placement on ${id} requires a parentId`,
      { id },
    );
  }

  const store = useStore();
  const strategyId = usePresetStrategy(id);
  // The shell reads the live `render` hint, which can keep a registered strategy from running.
  // Subscribed to here, a change would re-render this and write the declared hint back.
  const hasStrategy = !!strategyId && !!registry && registry.has(strategyId);
  // A config skipped under this zone's arrange lock applies on the unlock render.
  useForceRerenderOnLockChange(store, id);
  useForceRerenderOnLockChange(store, id, 'parent');
  // Read the parent's scope here, before the shell provides its own.
  const measure = useMeasure(id, useLayoutContext());
  return (
    <>
      <FinishBindingTeardowns store={store} />
      <ZoneShell
        {...props}
        {...(props.viewport && fit ? { fit } : {})}
        id={id}
        elementRef={elementRef}
        measure={measure}
        hasStrategy={hasStrategy}
      />
    </>
  );
}
