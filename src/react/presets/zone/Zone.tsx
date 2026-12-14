import { type CSSProperties, type ReactNode, useRef } from 'react';
import type { ChildSort } from '../../../child-sort.js';
import type { FitMode, Node, View } from '../../../index.js';
import { createNode, reconcileContainerConfig, reconcileContainerState } from '../../../index.js';
import { useLayoutContext } from '../../LayoutContext.js';
import { useStore } from '../../Provider.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import { useNodeBinding } from '../../useNodeBinding.js';
import { defined } from '../defined.js';
import { useMeasure } from '../layout-hooks.js';
import type { AffordanceHostProps, CommonBindingProps, PresentationalProps } from '../props.js';
import {
  lifecycleFor,
  makeReconciler,
  reconcileStrategy,
  useForceRerenderOnLockChange,
} from '../reconcile.js';
import { ZoneShell } from './ZoneShell.js';

/** Props for {@link Zone}. */
export interface ZoneProps extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  strategyId?: string;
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
   * wrapped in an absolute-positioned box at the strategy-computed rect.
   * When omitted, imperative-only children still occupy a strategy slot
   * but render no DOM — preserves previous behavior.
   */
  renderImperative?: (node: Node) => ReactNode;
  /**
   * Overrides the `kind` label, which drives the wrapper class and
   * `ChromeMap` dispatch — pass `kind="group"` for the old removed group preset.
   */
  kind?: string;
}

/**
 * A container preset: runs a layout strategy over its children and places
 * them. Used without `parentId` it is a root; given one it nests, which is how
 * a group is expressed (`<Zone parentId kind="group">`) — there is no separate
 * Group component.
 * @group Components
 */
export function Zone(props: ZoneProps) {
  // The config this component last declared. The factory writes the first one,
  // so the reconcile below sees a change only when the prop itself moves.
  const declaredConfig = useRef<unknown>(props.config ?? {});
  const policies = {
    allowsPinning: props.allowsPinning,
    autoPrune: props.autoPrune,
    autoUnsplit: props.autoUnsplit,
  };
  const declaredPolicies = useRef(policies);
  const declaredStrategy = useRef(props.strategyId ?? 'flow');
  const declaredRender = useRef(props.hints?.render);
  const { id } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'zone',
    lifecycle: lifecycleFor(props.hidden),
    factory: (id, parentId) => {
      // A flow zone never runs a strategy, so demanding an id for one would be
      // asking the consumer to name something that is then ignored.
      const flow = props.hints?.render === 'flow';
      if (!props.strategyId && !flow) {
        throw new Error(`windease: <Zone id="${id}"> requires a strategyId prop.`);
      }
      return createNode({
        id,
        kind: props.kind ?? 'zone',
        container: {
          strategyId: props.strategyId ?? 'flow',
          config: props.config ?? {},
          ...defined(policies),
        },
        parentId: parentId ?? undefined,
        meta: props.meta,
        hints: props.hints,
        order: props.order,
      });
    },
    reconcile: (store, id) => {
      const base = makeReconciler(props);
      base(store, id);
      if (declaredRender.current !== undefined && props.hints?.render === undefined) {
        store.setHints(id, { render: undefined });
      }
      declaredRender.current = props.hints?.render;
      declaredStrategy.current = reconcileStrategy(
        store,
        id,
        props.strategyId ?? 'flow',
        declaredStrategy.current,
      );
      if (props.state !== undefined) reconcileContainerState(store, id, props.state);
      declaredConfig.current = reconcileContainerConfig(
        store,
        id,
        props.config ?? {},
        declaredConfig.current,
      );
      if (!store.isLocked(id, 'arrange')) {
        const previous = declaredPolicies.current;
        if (previous.allowsPinning !== policies.allowsPinning) {
          store.setAllowsPinning(id, policies.allowsPinning ?? true);
        }
        if (previous.autoPrune !== policies.autoPrune) {
          store.setAutoPrune(id, policies.autoPrune ?? false);
        }
        if (previous.autoUnsplit !== policies.autoUnsplit) {
          store.setAutoUnsplit(id, policies.autoUnsplit ?? false);
        }
        declaredPolicies.current = policies;
      }
    },
  });

  const registry = useOptionalStrategyRegistry();
  const store = useStore();
  const strategyId = store.getNode(id)?.container?.strategyId;
  // A flow zone takes the plain path even with its strategy registered: the
  // hint is the declaration, not the absence of a registry entry.
  const canProvideLayout =
    props.hints?.render !== 'flow' && !!strategyId && !!registry && registry.has(strategyId);
  // A config skipped under this zone's arrange lock applies on the unlock render.
  useForceRerenderOnLockChange(store, id);
  useForceRerenderOnLockChange(store, store.getNode(id)?.membership?.parentId);
  // Read the parent's scope here, before the shell provides its own.
  const measure = useMeasure(id, useLayoutContext());
  const initialStrategy = store.getNodeTruth(id) ? undefined : props.strategyId;
  const preparesLayout =
    props.hints?.render !== 'flow' &&
    initialStrategy !== undefined &&
    registry?.has(initialStrategy) === true;
  return (
    <ZoneShell
      {...props}
      id={id}
      measure={measure}
      placesChildren={canProvideLayout || preparesLayout}
    />
  );
}

export function composeZoneStyle(props: ZoneProps): CSSProperties {
  return {
    ...(props.viewport ? { width: props.viewport.w, height: props.viewport.h } : null),
    ...props.style,
  };
}
