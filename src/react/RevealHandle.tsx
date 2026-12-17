import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';
import { shownChildren } from '../focus/strategy-visibility.js';
import { cancelOnEscape, watchRelease } from '../gesture-dom.js';
import {
  type Affordance,
  accessibleName,
  commitReveal,
  elementScale,
  type NodeId,
  type Rect,
  toLayoutDelta,
  trace,
  trackReveal,
} from '../index.js';
import type { LifecycleCap } from '../node.js';
import type { Store } from '../store/index.js';
import { CLICK_RESET, hitArea } from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import {
  activeElementFor,
  closestInComposedTree,
  findInDomScope,
  findInFocusScope,
  isVisibleFocusTarget,
  openShadowAncestry,
  visibleFocusWrapper,
} from './focus/domFocusAdapter.js';
import { useGesture } from './useGesture.js';

export interface RevealHandleProps {
  affordance: Affordance;
  store: Store;
  hitPad: number;
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
  canCommit?: (() => boolean) | undefined;
  tabStop: boolean;
  label: string | undefined;
  onActiveChange: (active: boolean) => void;
}

function revealedFocusTarget(
  store: Store,
  id: NodeId,
  canPresent: (id: NodeId) => boolean,
): NodeId | undefined {
  const node = store.getNodeTruth(id);
  if (node?.lifecycle.state !== 'visible') return undefined;
  if (store.canFocus(id) && canPresent(id)) return id;
  const shown = shownChildren(store, node);
  for (const child of store.getChildrenTruth(id)) {
    if (shown !== undefined && !shown.has(child.id)) continue;
    const target = revealedFocusTarget(store, child.id, canPresent);
    if (target !== undefined) return target;
  }
  return undefined;
}

function hasFocusCapability(store: Store, id: NodeId): boolean {
  const node = store.getNodeTruth(id);
  return Boolean(
    node &&
      node.lifecycle.state !== 'destroyed' &&
      (node.focus ||
        store.getChildrenTruth(id).some((child) => hasFocusCapability(store, child.id))),
  );
}

function revealAndFocus(
  store: Store,
  id: NodeId,
  button: HTMLButtonElement,
  show: () => void,
): void {
  const doc = button.ownerDocument;
  const view = doc.defaultView;
  const binding = closestInComposedTree(button, '.windease-focus-root') as HTMLElement | null;
  const workspaceScope = closestInComposedTree(button, '.windease-workspace') as HTMLElement | null;
  const workspace = store.getNodeTruth(id)?.membership === undefined ? workspaceScope : null;
  const scope = binding ?? workspaceScope ?? button.parentElement;
  const trees = new Set<Document | ShadowRoot>([doc, ...openShadowAncestry(button)]);
  // Capture ownership before showing the pane, whose listeners can move focus.
  const selected = store.focusedIdTruth;
  const caret = activeElementFor(button);
  const lifecycle = store.getNodeTruth(id)?.lifecycle;
  const shown = () => {
    const node = store.getNodeTruth(id);
    return node?.lifecycle === lifecycle && node?.lifecycle.state === 'visible';
  };
  show();
  if (!shown() || store.focusedIdTruth !== selected) return;
  const after = activeElementFor(button);
  if (
    after &&
    after !== doc.body &&
    after !== button &&
    after !== caret &&
    ![...trees].some((tree) => 'host' in tree && tree.host === after)
  )
    return;

  const rootSelector = `[data-workspace-root="${CSS.escape(id)}"]`;
  let fallback: HTMLElement | null = null;
  let cancelled = false;
  let offStore: (() => void) | undefined;
  let observer: MutationObserver | undefined;
  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    offStore?.();
    observer?.disconnect();
    for (const tree of trees) {
      tree.removeEventListener('focusin', onFocus, true);
      tree.removeEventListener('pointerdown', cancel, true);
      tree.removeEventListener('keydown', onKey, true);
    }
  };
  const onFocus = (event: Event) => {
    const target = event.composedPath()[0];
    if (target !== button && target !== fallback && target !== doc.body) cancel();
  };
  const onKey = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Tab' || (event as KeyboardEvent).key === 'Escape')
      cancel();
  };
  const mutations = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      'class',
      'style',
      'hidden',
      'inert',
      'data-node',
      'data-workspace-state',
      'open',
    ],
  };
  const listen = (tree: Document | ShadowRoot) => {
    tree.addEventListener('focusin', onFocus, true);
    tree.addEventListener('pointerdown', cancel, true);
    tree.addEventListener('keydown', onKey, true);
    observer?.observe(tree, tree === doc ? { childList: true, subtree: true } : mutations);
  };
  const discoverShadows = (root: Element | ShadowRoot) => {
    for (const host of [...('shadowRoot' in root ? [root] : []), ...root.querySelectorAll('*')]) {
      const shadow = host.shadowRoot;
      if (!shadow || trees.has(shadow)) continue;
      trees.add(shadow);
      listen(shadow);
      discoverShadows(shadow);
    }
  };
  const retry = () => {
    if (cancelled) return;
    if (scope?.isConnected === false || store.focusedIdTruth !== selected || !shown()) {
      cancel();
      return;
    }
    // Truth changes immediately, but the pane cannot mount before publication.
    if (store.getNode(id)?.lifecycle.state !== 'visible') return;
    if (!fallback && workspace) {
      fallback = binding
        ? (findInFocusScope(binding, rootSelector, isVisibleFocusTarget) ??
          visibleFocusWrapper(binding, id))
        : findInDomScope(
            workspace,
            rootSelector,
            (candidate) =>
              isVisibleFocusTarget(candidate) &&
              closestInComposedTree(candidate, '.windease-workspace') === workspace,
          );
      if (fallback) {
        if (!fallback.hasAttribute('tabindex')) fallback.tabIndex = -1;
        fallback.focus({ preventScroll: true });
      }
    }
    if (store.focusedIdTruth !== selected || cancelled) {
      cancel();
      return;
    }
    const root = fallback;
    if (root ?? scope) discoverShadows((root ?? scope)!);
    const target = revealedFocusTarget(store, id, (candidate) => {
      if (binding) return visibleFocusWrapper(binding, candidate) !== null;
      if (!workspace) return true;
      return Boolean(
        root &&
          findInDomScope(root, `[data-node="${CSS.escape(candidate)}"]`, isVisibleFocusTarget),
      );
    });
    if (target !== undefined) {
      cancel();
      store.focusNode(target);
    } else if ((!workspace || fallback) && !hasFocusCapability(store, id)) {
      cancel();
    }
  };
  if (scope && view?.MutationObserver) {
    observer = new view.MutationObserver(retry);
    observer.observe(scope, mutations);
  }
  for (const tree of trees) listen(tree);
  offStore = store.subscribe(() => queueMicrotask(retry));
  retry();
}

/**
 * The handle over a hidden pane's slot. Dragged the way the pane opens it arms,
 * and releasing there shows the pane. Keyboard and assistive activation show
 * it outright, while a pointer must move far enough to arm it.
 * It sends the strategy nothing: there is no size to write until the pane is
 * back.
 */
export function RevealHandle({
  affordance,
  store,
  hitPad,
  clipHitArea,
  canCommit,
  tabStop,
  label,
  onActiveChange,
}: RevealHandleProps) {
  const reveal = affordance.reveal;
  const last = useRef<{ x: number; y: number } | null>(null);
  const press = useRef<{
    target: HTMLButtonElement;
    pointerId: number;
    store: Store;
    kind: string;
    pane: string;
    lifecycle: LifecycleCap;
    direction: 1 | -1;
    scale: ReturnType<typeof elementScale>;
  } | null>(null);
  const travel = useRef(0);
  const name = reveal ? accessibleName(store, reveal.id as NodeId) : '';
  const show = useCallback(() => {
    if (canCommit?.() ?? true) commitReveal(store, affordance);
  }, [store, affordance, canCommit]);
  const revealWithKeyboard = useCallback(
    (button: HTMLButtonElement) => {
      const id = reveal?.id as NodeId | undefined;
      if (id === undefined || store.getNodeTruth(id)?.lifecycle.state !== 'hidden') return;
      revealAndFocus(store, id, button, show);
    },
    [store, reveal, show],
  );
  const isPane = (lifecycle: LifecycleCap) =>
    reveal !== undefined && store.getNodeTruth(reveal.id as NodeId)?.lifecycle === lifecycle;
  const [gesture, { armed, message }] = useGesture<LifecycleCap>({
    name: `reveal ${affordance.id}`,
    permits: (lifecycle) => isPane(lifecycle) && (canCommit?.() ?? true),
    commit: (lifecycle) => {
      if (isPane(lifecycle)) show();
    },
    show: () => reveal?.id ?? affordance.id,
    describe: () => `${name} will show. Release to confirm, Escape to cancel.`,
    onEnd: () => {
      travel.current = 0;
      last.current = null;
    },
  });

  const endGesture = useCallback(
    (commit: boolean, reason = 'pointercancel') => {
      if (commit) gesture.release();
      else gesture.cancel(reason);
    },
    [gesture],
  );

  const step = useCallback(
    (clientX: number, clientY: number) => {
      const held = press.current;
      if (!last.current || !reveal || !held) return;
      const sx = clientX - last.current.x;
      const sy = clientY - last.current.y;
      last.current = { x: clientX, y: clientY };
      const { dx, dy } = toLayoutDelta(sx, sy, held.scale);
      const state = trackReveal({
        reveal,
        travel: travel.current,
        delta: affordance.kind === 'resize-y' ? dy : dx,
      });
      travel.current = state.travel;
      gesture.offer(state.armed ? held.lifecycle : null);
    },
    [reveal, affordance.kind, gesture],
  );
  const latestStep = useRef(step);
  useLayoutEffect(() => {
    latestStep.current = step;
  }, [step]);
  const unlisten = useRef<(() => void) | null>(null);
  // Whether the owner has been told this handle is dragging. Separate from
  // `last`, which the gesture's own unmount cancel clears first.
  const active = useRef(false);
  const setActive = useCallback(
    (on: boolean) => {
      active.current = on;
      onActiveChange(on);
    },
    [onActiveChange],
  );
  const finish = useCallback(
    (commit: boolean, reason?: string) => {
      const held = press.current;
      if (!held) return;
      press.current = null;
      unlisten.current?.();
      unlisten.current = null;
      try {
        held.target.releasePointerCapture(held.pointerId);
      } catch {
        // ignore
      }
      try {
        endGesture(commit, reason);
      } finally {
        setActive(false);
      }
    },
    [setActive, endGesture],
  );
  useLayoutEffect(() => {
    const held = press.current;
    if (
      held &&
      (held.store !== store ||
        held.kind !== affordance.kind ||
        held.pane !== reveal?.id ||
        store.getNodeTruth(held.pane as NodeId)?.lifecycle !== held.lifecycle ||
        held.direction !== reveal?.direction)
    ) {
      finish(false, 'reveal context changed');
    }
  }, [affordance.kind, reveal?.id, reveal?.direction, finish, store]);

  const latestActive = useRef(onActiveChange);
  latestActive.current = onActiveChange;
  useLayoutEffect(
    () => () => {
      unlisten.current?.();
      unlisten.current = null;
      const held = press.current;
      press.current = null;
      if (held?.target.hasPointerCapture?.(held.pointerId))
        held.target.releasePointerCapture(held.pointerId);
      if (active.current) {
        active.current = false;
        latestActive.current(false);
      }
    },
    [],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button > 0 || press.current || !reveal) return;
      const lifecycle = store.getNodeTruth(reveal.id as NodeId)?.lifecycle;
      if (lifecycle?.state !== 'hidden' || !gesture.begin()) return;
      press.current = {
        target: e.currentTarget,
        pointerId: e.pointerId,
        store,
        kind: affordance.kind,
        pane: reveal.id,
        lifecycle,
        direction: reveal.direction,
        scale: elementScale(e.currentTarget),
      };
      last.current = { x: e.clientX, y: e.clientY };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // jsdom or unsupported — ignore.
      }
      // WebKit gives a press in its overlay scrollbar's strip to the scrollbar: no capture or
      // pointermove follows and the pointerup can land elsewhere, so the release is read here.
      unlisten.current?.();
      const { pointerId, pointerType } = e;
      // Read off the window for the same reason, so a lost capture cannot
      // strand the drag. Losing capture is not itself a cancel: the WebKit
      // press above may lose it before the release it still has to commit.
      const targetWindow = e.currentTarget.ownerDocument.defaultView;
      const onMove = (move: PointerEvent) => {
        if (move.pointerId === pointerId) latestStep.current(move.clientX, move.clientY);
      };
      targetWindow?.addEventListener('pointermove', onMove, true);
      const stopEscape = cancelOnEscape(() => finish(false, 'escape'), targetWindow);
      const onBlur = () => finish(false, 'window blur');
      const onNextPress = (next: PointerEvent) => {
        if (next.pointerId === pointerId || (next.isPrimary && next.pointerType === pointerType)) {
          finish(false, 'new pointer press');
        }
      };
      targetWindow?.addEventListener('blur', onBlur);
      targetWindow?.addEventListener('pointerdown', onNextPress, true);
      const stopRelease = watchRelease(
        pointerId,
        {
          up: (up) => {
            latestStep.current(up.clientX, up.clientY);
            trace('dnd', `reveal release: ${affordance.id} travel ${travel.current}`);
            finish(true);
          },
          cancel: () => {
            trace('dnd', `reveal cancel: ${affordance.id}`);
            finish(false);
          },
        },
        { capture: true, targetWindow },
      );
      unlisten.current = () => {
        stopRelease();
        stopEscape();
        targetWindow?.removeEventListener('blur', onBlur);
        targetWindow?.removeEventListener('pointerdown', onNextPress, true);
        targetWindow?.removeEventListener('pointermove', onMove, true);
      };
      setActive(true);
    },
    [setActive, finish, affordance.id, affordance.kind, reveal, gesture, store],
  );
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!press.current) revealWithKeyboard(e.currentTarget);
    },
    [revealWithKeyboard],
  );

  const { outerStyle, innerStyle } = hitArea(affordance, hitPad, reveal?.direction, clipHitArea);

  return (
    <>
      <button
        type="button"
        className="windease-affordance-hit"
        style={{
          ...CLICK_RESET,
          ...outerStyle,
          ...(outerStyle.width === 0 || outerStyle.height === 0 ? { pointerEvents: 'none' } : {}),
        }}
        data-affordance-hit={affordance.id}
        data-reveal-armed={armed !== null ? 'true' : undefined}
        onPointerDown={onPointerDown}
        draggable={false}
        onDragStart={preventNativeDrag}
        onClick={(event) => {
          if (event.detail === 0 && !press.current) revealWithKeyboard(event.currentTarget);
        }}
        onKeyDown={onKeyDown}
        tabIndex={tabStop ? 0 : -1}
        aria-label={label}
      >
        <span
          style={innerStyle}
          data-affordance={affordance.id}
          data-affordance-kind={affordance.kind}
        />
      </button>
      <div
        className="windease-live-region"
        aria-live="polite"
        aria-atomic="true"
        data-reveal-live=""
      >
        {message}
      </div>
    </>
  );
}
