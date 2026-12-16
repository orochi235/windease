import {
  type RefObject,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type { DragController, DropTargetOptions } from '../../dnd/DragController.js';
import type { AcceptPolicy } from '../../dnd/DragEngine/index.js';
import type { DropIntent, NodeId } from '../../index.js';
import { composedParent } from '../../view-dom.js';
import { DragContext } from './DragProvider.js';

/** Event callbacks read the latest committed inputs without replacing their registration. */
export function useCommittedOptions<T>(options: T): RefObject<T> {
  const latest = useRef(options);
  useInsertionEffect(() => {
    latest.current = options;
  });
  return latest;
}

/** Keep a target's layer stable while its options and live element change. */
export function useDropRegistration(
  controller: DragController | null,
  id: NodeId,
  enabled: boolean,
  ref: RefObject<Element | null>,
  options: DropTargetOptions,
  acceptPolicy?: AcceptPolicy,
  intentResolver?: object,
  indexResolver?: object,
): void {
  const latest = useCommittedOptions({ ref, options, acceptPolicy, intentResolver, indexResolver });
  const binding = useRef<{
    registration: ReturnType<DragController['registerDropTarget']>;
    options: DropTargetOptions;
    element: Element | null;
    acceptPolicy: AcceptPolicy | undefined;
    intentResolver: object | undefined;
    indexResolver: object | undefined;
  } | null>(null);
  useLayoutEffect(() => {
    if (!controller || !enabled) return;
    const { ref, options, acceptPolicy, intentResolver, indexResolver } = latest.current;
    const registration = controller.registerDropTarget(
      id,
      () => {
        const target = latest.current.ref.current;
        for (let node = target; node; node = composedParent(node)) {
          if (node.hasAttribute('inert')) return null;
        }
        return target;
      },
      options,
    );
    binding.current = {
      registration,
      options,
      element: ref.current,
      acceptPolicy,
      intentResolver,
      indexResolver,
    };
    return () => {
      registration();
      binding.current = null;
    };
  }, [controller, id, enabled, latest]);
  useLayoutEffect(() => {
    const current = binding.current;
    const element = ref.current;
    if (
      !current ||
      (current.options === options &&
        current.element === element &&
        current.acceptPolicy === acceptPolicy &&
        current.intentResolver === intentResolver &&
        current.indexResolver === indexResolver)
    )
      return;
    current.options = options;
    current.element = element;
    current.acceptPolicy = acceptPolicy;
    current.intentResolver = intentResolver;
    current.indexResolver = indexResolver;
    // Keep the same registration order, and refresh stationary offers using committed refs.
    current.registration.update(options);
  });
}

/** Options for {@link useDropTarget}. */
export interface UseDropTargetOptions {
  /** Whether this target takes the drop, from the prospective post-drop child
   *  list. `true` accepts even where the strategy would refuse, `false`
   *  refuses, `undefined` defers to it. */
  acceptPolicy?: AcceptPolicy;
  /** When false, skip registration. Useful for opt-in props on declarative
   *  presets where the hook must be called unconditionally to preserve hook
   *  order, but registration should depend on a runtime flag. Defaults to
   *  true. */
  enabled?: boolean;
  /** Map a cursor point (viewport coords) to a prospective insertion index
   *  among all the target's lifecycle-visible children, excluding the dragged
   *  node. Include children that a strategy withholds from the DOM, such as
   *  those on other pages. Returning undefined leaves `insertIndex` unset
   *  on the drag state (the strategy then falls back to "append"). */
  getInsertionIndex?: (point: { x: number; y: number }) => number | undefined;
  /** Map a cursor point to what kind of drop it is asking for. Takes
   *  precedence over `getInsertionIndex`. */
  getDropIntent?: (point: { x: number; y: number }) => DropIntent | undefined;
}

/**
 * Register `nodeId`'s element as a drop target. On drop within the element's
 * bounding rect, the controller invokes `store.moveNode(source, nodeId)`.
 *
 * @group Hooks
 */
export function useDropTarget(
  nodeId: NodeId,
  ref: RefObject<Element | null>,
  options: UseDropTargetOptions = {},
): void {
  const { enabled } = options;
  const latest = useCommittedOptions(options);
  const hasPolicy = options.acceptPolicy !== undefined;
  const hasIntent = options.getDropIntent !== undefined;
  const hasIndex = options.getInsertionIndex !== undefined;
  // Always read the controller via useContext (not useDragController) so that
  // trees without a <DragProvider> can still call this hook with
  // `enabled: false` (e.g. PresetShell's unconditional call). When enabled
  // and there's no provider, surface the same error the strict accessor
  // would have thrown.
  const controller = useContext(DragContext);
  if (enabled !== false && !controller) {
    throw new Error('useDropTarget requires a <DragProvider> ancestor');
  }
  const registrationOptions = useMemo<DropTargetOptions>(
    () => ({
      ...(hasPolicy ? { acceptPolicy: (details) => latest.current.acceptPolicy?.(details) } : {}),
      ...(hasIndex
        ? { getInsertionIndex: (point) => latest.current.getInsertionIndex?.(point) }
        : {}),
      ...(hasIntent
        ? { splits: true, getDropIntent: (point) => latest.current.getDropIntent?.(point) }
        : {}),
    }),
    [hasPolicy, hasIndex, hasIntent, latest],
  );
  useDropRegistration(
    controller,
    nodeId,
    enabled !== false,
    ref,
    registrationOptions,
    options.acceptPolicy,
    options.getDropIntent,
    options.getInsertionIndex,
  );
}
