import { useRef } from 'react';
import type { PlacementCommit } from '../../../index.js';
import { createNode, reconcileContainerConfig } from '../../../index.js';
import { assertPlacementProp } from '../../../reconcile.js';
import { useLayoutContext } from '../../LayoutContext.js';
import { useStore } from '../../Provider.js';
import { writeDuringRender } from '../../renderWrites.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import { useNodeBinding } from '../../useNodeBinding.js';
import { defined } from '../defined.js';
import { useMeasure, usePlacementControl, usePresetStrategy } from '../layout-hooks.js';
import type { AffordanceHostProps, CommonBindingProps, PresentationalProps } from '../props.js';
import {
  lifecycleFor,
  reconcileStrategy,
  useForceRerenderOnLockChange,
  usePresetReconciler,
} from '../reconcile.js';
import { PanelShell } from './PanelShell.js';

/** Props for {@link Panel}. */
export interface PanelProps extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  /** Kind registered for this panel, for chrome dispatch and drop policies. Defaults to 'panel'. */
  kind?: string;
  /** Promotes this panel to a container with the given strategy. Lets it host
   *  nested presets (`<Panel container={...}><Panel /></Panel>`). When absent,
   *  Panel is a leaf — nested presets will fail with "parent has no container".
   *  `config` reconciles the way `<Zone config>` does. */
  container?: { strategyId: string; config?: unknown };
  /** When true, wraps the panel's rendered content in a DragHandle so the
   *  user can drag this panel to another acceptsDrops target. */
  draggable?: boolean;
  /**
   * Makes this panel's placement controlled: a seam drag hands the bag it
   * would have written here instead of committing it, and the panel renders
   * whatever `placement` the host feeds back. The controlled counterpart to
   * declaring `placement` and letting the store own it.
   *
   * Pass the updated `placement` prop back after each callback to apply the
   * controlled change. Omit both props to let the store own placement.
   */
  onPlacementChange?: PlacementCommit;
  /**
   * Settle animation duration in ms for children moving between placements,
   * when `container` gives this panel a layout to run. Default 150. Set to 0
   * to disable.
   */
  settleMs?: number;
}

/**
 * A leaf node preset: focusable, optionally draggable, and rendered at
 * whatever rect its parent's strategy assigns. Needs a parent, whether from
 * enclosing JSX or an explicit `parentId`.
 *
 * Pass `container` to promote it to a container that hosts nested presets —
 * that, not a separate component, is how "a tray inside a window" is built.
 * @group Components
 */
export function Panel(props: PanelProps) {
  const declaredConfig = useRef<unknown>(props.container?.config ?? {});
  const declaredStrategy = useRef(props.container?.strategyId);
  const declaredContainer = useRef(props.container !== undefined);
  const { reconcile, reconcileLock } = usePresetReconciler(props);
  const { id } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      pinned: props.pinned,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'panel',
    lifecycle: lifecycleFor(props.hidden),
    factory: (id, parentId) => {
      if (!parentId) {
        throw new Error(
          `windease: <Panel id="${id}"> needs a parent — wrap it in a <Zone> or pass parentId explicitly.`,
        );
      }
      assertPlacementProp(id, props.placement);
      return createNode({
        id,
        parentId,
        focus: true,
        kind: props.kind ?? 'panel',
        meta: props.meta,
        placement: props.placement,
        hints: props.hints,
        order: props.order,
        ...(props.container
          ? {
              container: {
                strategyId: props.container.strategyId,
                config: props.container.config ?? {},
              },
            }
          : null),
      });
    },
    reconcile: (store, id) => {
      reconcile(store, id);
      if (props.container) {
        declaredStrategy.current = reconcileStrategy(
          store,
          id,
          props.container.strategyId,
          declaredStrategy.current ??
            store.getNodeTruth(id)?.container?.strategyId ??
            props.container.strategyId,
        );
        declaredConfig.current = reconcileContainerConfig(
          store,
          id,
          props.container.config ?? {},
          declaredConfig.current,
        );
      } else if (declaredContainer.current) {
        store.removeContainer(id);
        declaredStrategy.current = undefined;
        declaredConfig.current = {};
      }
      declaredContainer.current = props.container !== undefined;
    },
  });

  // A pending `pinned` prop that skipped because the parent was arrange-
  // locked, or a container config skipped under this node's own lock, needs a
  // re-render on unlock to re-run the reconcile above.
  const store = useStore();
  const container = props.container;
  const node = store.getNodeTruth(id);
  if (container && node && !node.container) {
    // A child registering in this render needs the capability in place.
    writeDuringRender(() => {
      reconcileLock(store, id);
      store.ensureContainer(id, container.strategyId, container.config ?? {});
    });
    declaredStrategy.current = container.strategyId;
    declaredConfig.current = container.config ?? {};
  }
  useForceRerenderOnLockChange(store, store.getNode(id)?.membership?.parentId);
  useForceRerenderOnLockChange(store, props.container ? id : undefined);
  usePlacementControl(id, props.onPlacementChange);
  // Read the parent's scope here, before PanelWithLayout provides its own.
  const measure = useMeasure(id, useLayoutContext());

  const registry = useOptionalStrategyRegistry();
  const strategyId = usePresetStrategy(id);
  const hostsLayout = !!container && !!strategyId && !!registry && registry.has(strategyId);
  return <PanelShell {...props} id={id} measure={measure} hostsLayout={hostsLayout} />;
}
