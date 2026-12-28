export default { title: 'Custom seam' };

import type { Story } from '@ladle/react';
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type Affordance,
  accessibleName,
  asNodeId,
  captureSeam,
  commitBury,
  createNode,
  destroyBlockedBy,
  elementFrame,
  type Node,
  type NodeId,
  type PointerSession,
  restoreSeam,
  type SeamCapture,
  Store,
  screenPoint,
  startPointerSession,
  stripStrategy,
  trackBury,
  whenTransactionSettles,
} from '../../index.js';
import { samePlacementValue } from '../../same-config.js';
import {
  type AffordanceRenderArgs,
  type ChromeMap,
  Container,
  Provider,
  StrategyRegistryProvider,
  useChildren,
  useGesture,
  useStore,
} from '../index.js';
import '../styles.css';
import './custom-seam.css';

const STRATEGIES = { strip: stripStrategy as never };
const ROOT = asNodeId('custom-seam-row');
const PANE_W = 240;
const GAP = 12;
const PADDING = 8;
const KEY_STEP = 8;
const VIEWPORT = { w: 3 * PANE_W + 2 * GAP + 2 * PADDING, h: 200 };
const PANES: Array<{ id: string; title: string; lockDestroy?: true }> = [
  { id: 'cs-files', title: 'Files' },
  { id: 'cs-editor', title: 'Editor' },
  { id: 'cs-terminal', title: 'Terminal', lockDestroy: true },
];

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: ROOT,
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: {
          axis: 'x',
          gap: GAP,
          padding: PADDING,
          resizeMode: 'neighbor',
          overshoot: 'destroy',
          buryThreshold: 24,
        },
      },
    }),
  );
  for (const pane of PANES) {
    const id = asNodeId(pane.id);
    s.registerNode(
      createNode({
        id,
        kind: 'panel',
        focus: true,
        parentId: ROOT,
        placement: { size: { w: PANE_W } },
        hints: { minSize: { w: 80, h: 0 } },
        meta: { title: pane.title },
        ...(pane.lockDestroy ? { lock: { destroy: true } } : {}),
      }),
    );
    s.showNode(id);
  }
  return s;
}

/**
 * A seam drawn by the app rather than the library: the lifecycle is the
 * library's `Gesture`, through `useGesture`; the decision to arm is
 * `trackBury`; the press is followed by `startPointerSession`.
 */
function GripSeam({ affordance, dispatch, onArm, onActive }: AffordanceRenderArgs) {
  const store = useStore();
  const bounds = affordance.bounds;
  const paneIds = affordance.affects ?? (affordance.childId ? [affordance.childId] : []);
  const paneNames = paneIds.map((id) => accessibleName(store.published, id as NodeId));
  const label =
    affordance.name ?? (paneNames.length ? `resize ${paneNames.join(' and ')}` : 'resize');
  const gripRef = useRef<HTMLDivElement>(null);
  const overshoot = useRef(0);
  const finalResize = useRef(false);
  const pointer = useRef<{ session: PointerSession; row: Element; x: number } | null>(null);
  const before = useRef<SeamCapture | null>(null);
  const lifecycles = useRef(new Map<NodeId, Node['lifecycle']>());
  const lastWritten = useRef(new Map<NodeId, Readonly<Record<string, unknown>>>());
  const sampleWritten = useRef(new Set<NodeId>());
  const sampleHeld = useRef(new Set<NodeId>());
  const resized = useRef(new Set<NodeId>());
  const key = useRef<string | null>(null);

  const beginResize = () => {
    before.current = captureSeam(store, affordance);
    lifecycles.current.clear();
    lastWritten.current.clear();
    resized.current.clear();
    for (const id of before.current.keys()) {
      const node = store.truth.getNode(id);
      if (node) lifecycles.current.set(id, node.lifecycle);
    }
  };
  const reportResize = () => {
    const original = before.current;
    before.current = null;
    key.current = null;
    if (!original) return;
    const changed: NodeId[] = [];
    const held: NodeId[] = [];
    for (const id of lastWritten.current.keys()) {
      const node = store.truth.getNode(id);
      const was = original.get(id);
      if (
        !was ||
        node?.membership?.parentId !== ROOT ||
        node.lifecycle !== lifecycles.current.get(id)
      )
        continue;
      if (!resized.current.has(id)) {
        held.push(id);
        continue;
      }
      const { size, share } = node.membership.placement;
      if (!samePlacementValue(size, was.size) || !samePlacementValue(share, was.share))
        changed.push(id);
    }
    if (changed.length > 0)
      store.events.emit('seam.resized', {
        affordanceId: affordance.id,
        parentId: ROOT,
        resized: changed,
        held,
      });
  };
  const restorePointer = () => {
    if (!before.current) return true;
    const owned = new Map();
    for (const [id, last] of lastWritten.current) {
      const node = store.truth.getNode(id);
      const placement = node?.membership?.placement;
      const original = before.current.get(id);
      if (
        placement &&
        original &&
        node?.membership?.parentId === ROOT &&
        node.lifecycle === lifecycles.current.get(id) &&
        samePlacementValue(placement.size, last.size) &&
        samePlacementValue(placement.share, last.share)
      )
        owned.set(id, original);
    }
    return restoreSeam(store, owned);
  };
  const send = (
    dx: number,
    written?: Set<NodeId>,
    permits?: (live: Affordance | undefined) => boolean,
    held?: Set<NodeId>,
  ) =>
    dispatch(
      { affordanceId: affordance.id, kind: 'drag', payload: { dx, dy: 0 } },
      written,
      held,
      permits,
    );
  const readLiveSeam = () => {
    let seam: Affordance | undefined;
    send(0, undefined, (live) => {
      seam = live;
      return false;
    });
    return seam;
  };
  const [gesture, { active, armed, message }] = useGesture<NodeId>({
    name: `grip ${affordance.id}`,
    permits: (id) => destroyBlockedBy(store.truth, id) === null,
    commit: (victim) => {
      const seam = readLiveSeam();
      if (
        !seam?.bounds ||
        seam.bounds.atMin === seam.bounds.atMax ||
        !(
          (seam.bounds.atMin && seam.bury?.atMin === victim) ||
          (seam.bounds.atMax && seam.bury?.atMax === victim)
        )
      )
        return;
      const grip = gripRef.current;
      const doc = grip?.ownerDocument;
      const row = grip?.closest(`[data-node-container-root][data-node-container="${ROOT}"]`);
      const index =
        grip && doc?.activeElement === grip && row
          ? Array.from(row.querySelectorAll('[data-grip]')).indexOf(grip)
          : -1;
      if (commitBury(store, seam, victim) && row && doc && index >= 0) {
        doc.defaultView?.requestAnimationFrame(() => {
          if (grip?.isConnected || doc.activeElement !== doc.body) return;
          const handles = row.querySelectorAll<HTMLElement>('[data-grip]');
          const next =
            handles[Math.min(index, handles.length - 1)] ??
            row.querySelector<HTMLElement>('[data-node][tabindex]');
          next?.focus({ preventScroll: true });
        });
      }
    },
    settle: (done) => whenTransactionSettles(store, done),
    describe: (victim) => `${accessibleName(store.published, victim)} will close`,
    onArm,
    onEnd: () => {
      const drag = pointer.current;
      pointer.current = null;
      onActive(false, finalResize.current);
      finalResize.current = false;
      overshoot.current = 0;
      drag?.session.end();
      reportResize();
    },
  });
  const bury = affordance.bury;
  useLayoutEffect(() => {
    const excess = overshoot.current;
    if (excess === 0) return;
    const atEnd = excess > 0 ? bounds?.atMax : bounds?.atMin;
    const victim = excess > 0 ? bury?.atMax : bury?.atMin;
    if (atEnd && bounds?.atMin !== bounds?.atMax && (armed === null || armed === victim)) return;
    overshoot.current = 0;
    gesture.offer(null);
  }, [armed, bounds, bury, gesture]);

  const resize = (
    dx: number,
    permits?: (live: Affordance | undefined) => boolean,
    isFinal = false,
  ) => {
    const written = sampleWritten.current;
    const held = sampleHeld.current;
    written.clear();
    held.clear();
    send(dx, written, permits, held);
    if (isFinal && written.size) finalResize.current = true;
    for (const id of written) resized.current.add(id);
    const remember = (ids: Set<NodeId>) => {
      for (const id of ids) {
        const node = store.truth.getNode(id);
        const placement = node?.membership?.placement;
        if (placement && node?.lifecycle === lifecycles.current.get(id))
          lastWritten.current.set(id, placement);
      }
    };
    remember(written);
    remember(held);
  };
  const move = (dx: number, isPointer = false, isFinal = false) => {
    const captured: { before?: Affordance | undefined } = {};
    resize(
      dx,
      (live) => {
        captured.before = live;
        return live?.kind === affordance.kind;
      },
      isFinal,
    );

    const { before } = captured;
    const bury = before?.bury;
    const liveBounds = before?.bounds;
    if (!before || !bury || !liveBounds) {
      overshoot.current = 0;
      gesture.offer(null);
      return;
    }
    const travel = isPointer ? before.buryTravel : undefined;
    const previous = overshoot.current;
    const stillAtEnd = previous > 0 ? liveBounds.atMax : liveBounds.atMin;
    const next = trackBury({
      bury,
      overshoot: stillAtEnd && previous * dx >= 0 ? previous : 0,
      delta: dx,
      atMin: liveBounds.atMin,
      atMax: liveBounds.atMax,
      travelToEnd: Math.max(
        0,
        dx > 0
          ? (travel?.max ?? liveBounds.valueMax - liveBounds.valueNow)
          : (travel?.min ?? liveBounds.valueNow - liveBounds.valueMin),
      ),
      canDestroy: () => true,
    });
    overshoot.current = next.overshoot;
    gesture.offer(next.armed ? ((next.candidateId as NodeId | undefined) ?? null) : null);
  };

  const latestMove = useRef(move);
  useLayoutEffect(() => {
    latestMove.current = move;
  });
  const samplePointer = (event: Pick<MouseEvent, 'clientX' | 'clientY'>, isFinal = false) => {
    const activePointer = pointer.current;
    if (!activePointer) return;
    const x = elementFrame(activePointer.row).toLayout(screenPoint(event)).x;
    const dx = x - activePointer.x;
    if (dx === 0) return;
    activePointer.x = x;
    latestMove.current(dx, true, isFinal);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || pointer.current !== null) return;
    const row = e.currentTarget.closest('[data-node-container-root]');
    if (!row) return;
    reportResize();
    if (gesture.state().active) gesture.cancel('pointer start');
    if (!gesture.begin()) return;
    beginResize();
    onActive(true);
    const session = startPointerSession(e, {
      targetWindow: e.currentTarget.ownerDocument.defaultView,
      move: (event) => samplePointer(event),
      release: (event) => {
        let sampled = false;
        try {
          samplePointer(event, true);
          sampled = true;
        } finally {
          if (sampled) gesture.release();
          else gesture.cancel('release sample failed');
        }
      },
      cancel: (reason) => {
        if (restorePointer()) before.current = null;
        gesture.cancel(reason);
      },
    });
    pointer.current = { session, row, x: elementFrame(row).toLayout(screenPoint(e)).x };
    session.capture(e.currentTarget);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (pointer.current === null && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      if (key.current !== e.key) {
        reportResize();
        gesture.cancel('jump to endpoint');
        beginResize();
        key.current = e.key;
      }
      const live = readLiveSeam()?.bounds;
      if (live) {
        const endpoint = e.key === 'Home' ? live.valueMin : live.valueMax;
        resize(endpoint - live.valueNow);
      }
      return;
    }
    const dx = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0;
    if (dx !== 0 && pointer.current === null) {
      e.preventDefault();
      if (!gesture.state().active && !gesture.begin()) return;
      if (key.current !== e.key) {
        reportResize();
        beginResize();
        key.current = e.key;
      }
      move(dx);
    } else if (e.key === 'Enter' && pointer.current === null && gesture.state().armed !== null) {
      e.preventDefault();
      gesture.release();
    } else if (e.key === 'Escape' && gesture.state().active) {
      e.preventDefault();
      gesture.cancel('escape');
    }
  };

  const { x, y, w, h } = affordance.rect;
  // Geometry comes from the strategy each render; there is no static class for it.
  const place: CSSProperties = { left: x, top: y, width: w, height: h };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable, draggable separator; <hr> takes neither focus nor children.
    <div
      ref={gripRef}
      className="cs-grip"
      style={place}
      data-grip={affordance.id}
      data-grip-active={active ? '' : undefined}
      data-grip-armed={armed !== null ? '' : undefined}
      role="separator"
      tabIndex={0}
      aria-orientation={bounds?.orientation === 'vertical' ? 'horizontal' : 'vertical'}
      aria-valuenow={bounds ? Math.round(bounds.valueNow) : undefined}
      aria-valuemin={bounds ? Math.round(bounds.valueMin) : undefined}
      aria-valuemax={bounds ? Math.round(bounds.valueMax) : undefined}
      aria-label={label}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onKeyUp={(event) => {
        if (key.current === event.key) reportResize();
      }}
      onBlur={() => {
        if (pointer.current === null) {
          reportResize();
          gesture.cancel('blur');
        }
      }}
    >
      {armed !== null ? <span className="cs-grip__badge">✕</span> : null}
      <span className="windease-live-region" aria-live="polite" data-grip-live="">
        {message}
      </span>
    </div>
  );
}

function Readout() {
  const store = useStore();
  const [resize, setResize] = useState({ count: 0, panes: '' });
  useLayoutEffect(
    () =>
      store.events.on('seam.resized', ({ resized }) => {
        const panes = resized.map((id) => accessibleName(store.truth, id)).join(', ');
        setResize((last) => ({ count: last.count + 1, panes }));
      }),
    [store],
  );
  const children = useChildren(ROOT);
  return (
    <p className="cs-readout">
      Still open:{' '}
      <span data-testid="cs-readout">
        {children.map((n) => String(n.meta?.title ?? n.id)).join(', ')}
      </span>
      {' · Resize reports: '}
      <span data-testid="cs-resize-report">
        {resize.count}
        {resize.panes && ` (${resize.panes})`}
      </span>
    </p>
  );
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="cs-panel">
      <header className="cs-panel__title">{String(node.meta?.title ?? node.id)}</header>
      {node.lock?.destroy ? <p className="cs-panel__note">Destroy-locked.</p> : null}
    </div>
  ),
};

export const BuryWithUseGesture: Story = () => {
  const store = useMemo(() => makeStore(), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="cs-seam-frame">
          <Container
            parentId={ROOT}
            chrome={chrome}
            viewport={VIEWPORT}
            affordances={(args) => <GripSeam {...args} />}
            className="windease-zone cs-zone"
          />
        </div>
        <Readout />
        <div className="cs-prose">
          <p>
            These seams are drawn by the story, not the library: a function passed to{' '}
            <code>affordances</code> renders a component that runs its drag through{' '}
            <code>useGesture</code>. Push the seam between <b>Files</b> and <b>Editor</b> right,
            past Editor's floor, until a ✕ appears; release to close Editor. <kbd>Escape</kbd> ends
            the drag, cancels the pending close, and puts the panes back where they started.
          </p>
          <p>
            From the keyboard: <kbd>Tab</kbd> to a seam, <kbd>→</kbd> until it arms,{' '}
            <kbd>Enter</kbd> to close, or <kbd>Escape</kbd> to cancel the pending close and keep the
            current sizes. <kbd>Home</kbd> and <kbd>End</kbd> move straight to the resize limits.{' '}
            <b>Terminal</b> is destroy-locked, so pushing the seam against Terminal cannot arm it.
            Pushing the same seam against Editor can still arm Editor.
          </p>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
