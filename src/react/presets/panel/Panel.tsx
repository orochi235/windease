import { useRef } from 'react';
import type { Node, PlacementCommit } from '../../../index.js';
import { createNode } from '../../../index.js';
import { assertPlacementProp } from '../../../reconcile.js';
import { useLayoutContext } from '../../LayoutContext.js';
import { useStore } from '../../Provider.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import { FinishBindingTeardowns, useNodeBinding } from '../../useNodeBinding.js';
import { defined } from '../defined.js';
import { useMeasure, usePlacementControl, usePresetStrategy } from '../layout-hooks.js';
import type { AffordanceHostProps, CommonBindingProps, PresentationalProps } from '../props.js';
import {
  lifecycleFor,
  reconcilePresetConfig,
  reconcileStrategy,
  useContainerDeclarationTarget,
  useForceRerenderOnLockChange,
  usePresetReconciler,
} from '../reconcile.js';
import { PanelShell } from './PanelShell.js';

/** Props for {@link Panel}. */
export interface PanelProps extends CommonBindingProps, PresentationalProps, AffordanceHostProps {
  /** Kind registered for this panel, for chrome dispatch and drop policies. Defaults to 'panel'. */
  kind?: string;
  /** Promotes this panel to a container with the given strategy. Lets it host
   *  nested presets (`<Panel container={...}><Panel /></Panel>`). A container
   *  capability added directly to this node also supports nested presets.
   *  `config` reconciles the way `<Zone config>` does. */
  container?: { strategyId: string; config?: unknown };
  /** `false` keeps the panel out of the focus model: no tab stop of its own, and no `group` role. Read when the panel
   *  mounts. Default `true`. */
  focusable?: boolean;
  /** When true, the panel's own shell is a grip for dragging it to another
   *  acceptsDrops target. */
  draggable?: boolean;
  /** Draw store-owned children, including panes dropped into this container. */
  renderImperative?: (node: Node) => import('react').ReactNode;
  /**
   * Makes this panel's placement controlled: a seam drag hands the bag it
   * would have written here instead of committing it, and the panel renders
   * whatever `placement` the host feeds back. The controlled counterpart to
   * declaring `placement` and letting the store own it.
   *
   * Pass the updated `placement` prop back after each callback to apply the
   * controlled change. The proposed bag includes removed keys with value
   * `undefined`. Preserve those keys to remove them. Omitted keys leave their
   * current values alone. Omit both props to let the store own placement.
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
  const registry = useOptionalStrategyRegistry();
  const declaredConfig = useRef<unknown>(props.container?.config ?? {});
  const declaredStrategy = useRef(props.container?.strategyId);
  const changedContainer = useContainerDeclarationTarget();
  const declaredContainer = useRef(props.container !== undefined);
  const declaredKind = useRef(props.kind ?? 'panel');
  const container = props.container;
  const { reconcile, reconcileLock } = usePresetReconciler(props);
  const { id, ownerToken, elementRef } = useNodeBinding({
    ...defined({
      id: props.id,
      parentId: props.parentId,
      order: props.order,
      pinned: props.pinned,
      rehome: props.rehome,
    }),
    kindHintForAutoId: 'panel',
    lifecycle: lifecycleFor(props.hidden),
    reconcileLock,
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
        focus: props.focusable ?? true,
        kind: props.kind ?? 'panel',
        meta: props.meta,
        placement: props.placement,
        hints: props.hints,
        lock: props.lock,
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
    prepareContainer: container
      ? (store, id) => {
          if (store.truth.isLocked(id, 'arrange')) reconcileLock(store, id);
          if (store.truth.isLocked(id, 'arrange')) return;
          store.ensureContainer(id, container.strategyId, container.config ?? {});
          const node = store.truth.getNode(id);
          if (node) changedContainer(node);
          declaredStrategy.current = container.strategyId;
          declaredConfig.current = container.config ?? {};
          declaredContainer.current = true;
          reconcileLock(store, id);
        }
      : undefined,
    reconcile: (store, id) => {
      reconcile(store, id);
      const kind = props.kind ?? 'panel';
      if (kind !== declaredKind.current) {
        store.setKind(id, kind);
        declaredKind.current = kind;
      }
      const live = store.truth.getNode(id);
      const liveContainer = live?.container;
      if (container && liveContainer) {
        if (changedContainer(live)) {
          declaredStrategy.current = undefined;
          declaredConfig.current = undefined;
        }
        declaredContainer.current = true;
        declaredStrategy.current = reconcileStrategy(
          store,
          id,
          container.strategyId,
          declaredStrategy.current,
        );
        declaredConfig.current = reconcilePresetConfig(
          store,
          id,
          container.config ?? {},
          declaredConfig.current,
          registry,
        );
      } else if (
        !container &&
        declaredContainer.current &&
        !liveContainer?.childOrder.length &&
        !store.truth.isLocked(id, 'arrange')
      ) {
        store.removeContainer(id);
        declaredStrategy.current = undefined;
        declaredConfig.current = {};
        declaredContainer.current = false;
      }
    },
  });
  // Validate before any insertion effect can promote the existing record.
  assertPlacementProp(id, props.placement);

  // A pending `pinned` prop that skipped because the parent was arrange-
  // locked, or a container config skipped under this node's own lock, needs a
  // re-render on unlock to re-run the reconcile above.
  const store = useStore();
  useForceRerenderOnLockChange(store, id, 'parent');
  useForceRerenderOnLockChange(store, id);
  const onPlacementChange = props.onPlacementChange;
  usePlacementControl(
    id,
    ownerToken,
    onPlacementChange &&
      ((next, change) => {
        const current = store.truth.getNode(id)?.membership?.placement;
        const { pinned: _pinned, ...proposal } = next;
        const removed = Object.keys(current ?? {}).filter(
          (key) => key !== 'pinned' && !Object.hasOwn(proposal, key),
        );
        onPlacementChange(
          { ...proposal, ...Object.fromEntries(removed.map((key) => [key, undefined])) },
          change,
        );
      }),
  );
  // Read the parent's scope here, before PanelWithLayout provides its own.
  const measure = useMeasure(id, useLayoutContext());

  const strategyId = usePresetStrategy(id);
  const hostsLayout = strategyId !== undefined && registry?.has(strategyId) === true;
  return (
    <>
      <FinishBindingTeardowns store={store} />
      <PanelShell
        {...props}
        id={id}
        elementRef={elementRef}
        measure={measure}
        hostsLayout={hostsLayout}
      />
    </>
  );
}
