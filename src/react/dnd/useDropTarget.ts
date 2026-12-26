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
import { composedParent, isNativeModal } from '../../view-dom.js';
import { DragContext } from './DragProvider.js';

/** Event callbacks read the latest committed inputs without replacing their registration. */
export function useCommittedOptions<T>(options: T): RefObject<T> {
  const latest = useRef(options);
  useInsertionEffect(() => {
    latest.current = options;
  });
  return latest;
}

function eligibleElement(target: Element | null): Element | null {
  if (!target?.isConnected) return null;
  for (let node: Element | null = target; node; node = composedParent(node)) {
    if (node.hasAttribute('inert')) return null;
    if (isNativeModal(node)) return target;
  }
  return target;
}

/**
 * Keep a target's layer stable while its options and live element change. A drag
 * reads the committed options and element on every frame, so only two changes
 * have to be reported: other options, and another policy, whose answers are reused.
 */
export function useDropRegistration(
  controller: DragController | null,
  id: NodeId,
  enabled: boolean,
  ref: RefObject<Element | null>,
  options: DropTargetOptions,
  acceptPolicy?: AcceptPolicy,
): void {
  const latest = useCommittedOptions({ ref, options, acceptPolicy });
  const binding = useRef<{
    registration: ReturnType<DragController['registerDropTarget']>;
    options: DropTargetOptions;
    acceptPolicy: AcceptPolicy | undefined;
  } | null>(null);
  useLayoutEffect(() => {
    if (!controller || !enabled) return;
    const { options, acceptPolicy } = latest.current;
    const readElement = () => eligibleElement(latest.current.ref.current);
    const registration = controller.registerDropTarget(id, readElement, options);
    binding.current = { registration, options, acceptPolicy };
    return () => {
      registration();
      binding.current = null;
    };
  }, [controller, id, enabled, latest]);
  useLayoutEffect(() => {
    const current = binding.current;
    if (!current || (current.options === options && current.acceptPolicy === acceptPolicy)) return;
    current.options = options;
    current.acceptPolicy = acceptPolicy;
    // Keep the same registration order.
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
  );
}
