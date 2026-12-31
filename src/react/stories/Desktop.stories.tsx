export default { title: 'Desktop' };

import type { Story } from '@ladle/react';
import { type MouseEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  type Node,
  type NodeId,
  type PointerSession,
  Store,
  shelfStrategy,
  startPointerSession,
  stripStrategy,
  type View,
  zoomView,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  FocusProvider,
  Panel,
  Provider,
  StrategyRegistryProvider,
  useDragController,
  useStore,
  Zone,
} from '../index.js';
import './desktop.css';
import './windease.css';

const STRATEGIES = { desktop: desktopStrategy(shelfStrategy) as never };

const ZONE_ID = asNodeId('desktop');

/** Registered in this order, so each window starts above the one before it. */
const WINDOWS: { id: string; x: number; y: number; w: number; h: number }[] = [
  { id: 'win-1', x: 16, y: 96, w: 200, h: 140 },
  { id: 'win-2', x: 136, y: 150, w: 200, h: 140 },
  { id: 'win-3', x: 40, y: 24, w: 180, h: 120 },
];

const ICONS = ['icon-1', 'icon-2', 'icon-3'];

interface Args {
  minimize: 'shade' | 'icon';
}

function useDesktopStore(minimize: Args['minimize']): Store {
  const [store] = useState(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE_ID,
        container: {
          strategyId: 'desktop',
          config: { raise: 'click', minimize, gap: 8, iconWidth: 72, iconHeight: 64 },
        },
      }),
    );
    for (const id of ICONS) {
      s.registerNode(
        createNode({
          kind: 'icon',
          id: asNodeId(id),
          parentId: ZONE_ID,
          placement: { icon: true },
          hints: { preferredSize: { w: 72, h: 64 } },
        }),
      );
      s.showNode(asNodeId(id));
    }
    for (const { id, x, y, w, h } of WINDOWS) {
      s.registerNode(
        createNode({
          kind: 'window',
          focus: true,
          id: asNodeId(id),
          parentId: ZONE_ID,
          placement: { x, y },
          hints: { preferredSize: { w, h } },
          meta: { title: id },
        }),
      );
      s.showNode(asNodeId(id));
    }
    return s;
  });
  useLayoutEffect(() => {
    store.updateContainerConfig(ZONE_ID, { minimize });
  }, [store, minimize]);
  return store;
}

function DesktopWindow({ node, minimize }: { node: Node; minimize: Args['minimize'] }) {
  const store = useStore();
  const minimized = node.membership?.placement.minimized === true;
  const iconified = minimized && minimize === 'icon';
  const title = String(node.meta?.title ?? node.id);
  const control = useRef<HTMLButtonElement>(null);
  const focusAfterIconChange = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    if (focusAfterIconChange.current === iconified) {
      focusAfterIconChange.current = null;
      control.current?.focus({ preventScroll: true });
    }
  }, [iconified]);

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget;
    if (minimize === 'icon' && button.ownerDocument.activeElement === button) {
      focusAfterIconChange.current = !iconified;
    }
    store.patchPlacement(node.id, { minimized: !minimized });
  }

  if (iconified) {
    return (
      <button
        ref={control}
        type="button"
        className="desktop-icon desktop-icon--window"
        data-testid={`restore-${node.id}`}
        aria-label={`Restore ${title}`}
        onClick={toggle}
      >
        {title}
      </button>
    );
  }

  return (
    <div className="desktop-window">
      <header className="desktop-window__bar">
        <span>{title}</span>
        <button
          ref={control}
          type="button"
          className="desktop-window__button"
          data-testid={`minimize-${node.id}`}
          aria-label={`${minimized ? 'Restore' : 'Minimize'} ${title}`}
          onFocus={() => store.raise(node.id)}
          onClick={toggle}
        >
          {minimized ? '▢' : '–'}
        </button>
      </header>
      <div className="desktop-window__body">{String(node.id)}</div>
    </div>
  );
}

function DesktopZone({ minimize }: Args) {
  const store = useDesktopStore(minimize);
  const chrome: ChromeMap = useMemo(
    () => ({
      icon: ({ node }) => (
        <div className="desktop-icon" data-testid={`icon-${node.id}`}>
          {String(node.id)}
        </div>
      ),
      window: ({ node }) => <DesktopWindow node={node} minimize={minimize} />,
    }),
    [minimize],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="desktop-demo">
          <Container
            parentId={ZONE_ID}
            chrome={chrome}
            viewport={{ w: 480, h: 360 }}
            className="windease-zone"
          />
        </div>
        <p className="desktop-hint">
          Press a window to raise it. Minimize{' '}
          {minimize === 'shade' ? 'rolls it up in place' : 'sends it to the icon row'}.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** Windows overlap over a shelf of icons; minimize rolls a window up where it is. */
export const Shade: Story<Args> = (args) => <DesktopZone {...args} />;
Shade.args = { minimize: 'shade' };
Shade.argTypes = { minimize: { options: ['shade', 'icon'], control: { type: 'radio' } } };

/** Minimize turns a window into an icon in the row beneath; pressing it restores it. */
export const IconMinimize: Story<Args> = (args) => <DesktopZone {...args} />;
IconMinimize.args = { minimize: 'icon' };
IconMinimize.argTypes = Shade.argTypes;

const BAR_HEIGHT = 26;

interface BehaviorArgs {
  drag: 'true' | 'x' | 'y' | 'false';
  clamp: 'none' | 'bar' | 'all';
  overflowMode: 'scroll' | 'clip';
  minimizable: boolean;
  resizable: boolean;
  /** Keep the palette on the top layer, above every window you raise. */
  layer: boolean;
  minimize: 'shade' | 'icon';
  iconFrom: 'top-left' | 'bottom-left' | 'top-right' | 'bottom-right';
  wrap: boolean;
}

const BEHAVIOR_WINDOWS: { id: string; x: number; y: number; w: number; h: number }[] = [
  { id: 'win-1', x: 24, y: 24, w: 200, h: 140 },
  { id: 'win-2', x: 180, y: 120, w: 220, h: 150 },
  // Saved on a monitor to the left that is no longer plugged in.
  { id: 'win-3', x: -300, y: 190, w: 200, h: 120 },
  { id: 'palette', x: 320, y: 90, w: 140, h: 100 },
];

const PALETTE = asNodeId('palette');

const BEHAVIOR_ICONS = ['disk', 'trash'];

const behaviorDesktop = desktopStrategy(shelfStrategy);
const behaviorStrategies = (pressed: ReadonlyMap<string, number>) => ({
  desktop: {
    ...behaviorDesktop,
    layout(input: Parameters<typeof behaviorDesktop.layout>[0]) {
      const result = behaviorDesktop.layout(input);
      if (input.options?.overflowMode !== 'clip') return result;
      const { w, h } = input.container;
      return {
        ...result,
        affordances: result.affordances.filter(
          ({ id, rect }) =>
            (rect.x < w && rect.y < h && rect.x + rect.w > 0 && rect.y + rect.h > 0) ||
            pressed.has(id),
        ),
      };
    },
  } as never,
});

function behaviorConfig(args: BehaviorArgs): Record<string, unknown> {
  const drag = args.drag === 'true' ? true : args.drag === 'false' ? false : args.drag;
  return {
    handleSize: BAR_HEIGHT,
    drag,
    clamp: args.clamp === 'none' ? undefined : args.clamp,
    overflowMode: args.overflowMode,
    inner: args.overflowMode === 'clip' ? { overflowMode: 'unplaced', gap: 8 } : undefined,
    minimizable: args.minimizable,
    resizable: args.resizable,
    minimize: args.minimize,
    iconFrom: args.iconFrom,
    wrap: args.wrap,
    cascade: 40,
    gap: 8,
    iconWidth: 72,
    iconHeight: 64,
  };
}

function addBehaviorWindow(
  s: Store,
  id: string,
  size: { w: number; h: number },
  placement: Record<string, unknown> = {},
) {
  s.registerNode(
    createNode({
      kind: 'window',
      focus: true,
      id: asNodeId(id),
      parentId: ZONE_ID,
      placement,
      hints: { preferredSize: size, minSize: { w: 120, h: 60 } },
      meta: { title: id },
    }),
  );
  s.showNode(asNodeId(id));
}

function useBehaviorStore(args: BehaviorArgs): Store {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE_ID,
        container: { strategyId: 'desktop', config: { raise: 'click' } },
      }),
    );
    for (const id of BEHAVIOR_ICONS) {
      s.registerNode(
        createNode({
          kind: 'icon',
          id: asNodeId(id),
          parentId: ZONE_ID,
          placement: { icon: true },
          hints: { preferredSize: { w: 72, h: 64 } },
        }),
      );
      s.showNode(asNodeId(id));
      s.setPinned(asNodeId(id));
    }
    for (const { id, x, y, w, h } of BEHAVIOR_WINDOWS) {
      addBehaviorWindow(s, id, { w, h }, { x, y });
    }
    return s;
  }, []);
  // A patch, so an arg set back to 'none' has to arrive as undefined to delete its key.
  const patch = behaviorConfig(args);
  const patchKey = JSON.stringify(patch);
  // biome-ignore lint/correctness/useExhaustiveDependencies: patchKey is patch's value identity.
  useLayoutEffect(() => {
    if (patch.minimizable === false) {
      for (const child of store.getChildren(ZONE_ID)) {
        if (child.membership?.placement.minimized === true) {
          store.patchPlacement(child.id, { minimized: undefined });
        }
      }
    }
    store.updateContainerConfig(ZONE_ID, patch);
  }, [store, patchKey]);
  useLayoutEffect(() => {
    store.patchPlacement(PALETTE, { layer: args.layer ? 'top' : undefined });
  }, [store, args.layer]);
  return store;
}

/** Draws the bar; the story styles the strategy's minimize affordance directly. */
function behaviorChrome(minimize: BehaviorArgs['minimize']): ChromeMap {
  return {
    icon: ({ node }) => <div className="desktop-icon">{String(node.id)}</div>,
    window: ({ node }) => {
      const minimized = node.membership?.placement.minimized === true;
      if (minimized && minimize === 'icon') {
        return (
          <div className="desktop-icon desktop-icon--window">
            {String(node.meta?.title ?? node.id)}
          </div>
        );
      }
      return (
        <div className="desktop-window">
          <header className="desktop-window__bar">
            <span>{String(node.meta?.title ?? node.id)}</span>
          </header>
          <div className="desktop-window__body">{String(node.id)}</div>
        </div>
      );
    },
  };
}

function BehaviorZone(args: BehaviorArgs) {
  const store = useBehaviorStore(args);
  const drag = String(args.drag);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pressed] = useState(() => new Map<string, number>());
  const [sessions] = useState(() => new Set<PointerSession>());
  useEffect(
    () => () => {
      for (const session of sessions) session.end();
      sessions.clear();
      pressed.clear();
    },
    [pressed, sessions],
  );
  const strategies = useMemo(() => behaviorStrategies(pressed), [pressed]);
  const clipRevision = useRef(0);
  const chrome = useMemo(() => behaviorChrome(args.minimize), [args.minimize]);
  const added = useRef(0);
  // No position, so the desktop cascades it.
  const addWindow = () => {
    added.current++;
    addBehaviorWindow(store, `new-${added.current}`, { w: 160, h: 100 });
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <div
          ref={scrollRef}
          onPointerDownCapture={(event) => {
            if (event.button !== 0 || !(event.target instanceof Element)) return;
            const id = event.target
              .closest('div[data-affordance-hit]')
              ?.getAttribute('data-affordance-hit');
            if (!id) return;
            const view = event.currentTarget.ownerDocument.defaultView;
            const finish = () => {
              // Native listeners later in this event still need the handle for their final sample.
              view?.setTimeout(() => {
                if (!sessions.delete(session)) return;
                const count = pressed.get(id);
                if (count !== undefined && count > 1) {
                  pressed.set(id, count - 1);
                  return;
                }
                pressed.delete(id);
                const config = store.getNode(ZONE_ID)?.container?.config;
                if (
                  config &&
                  typeof config === 'object' &&
                  'overflowMode' in config &&
                  config.overflowMode === 'clip'
                )
                  store.updateContainerConfig(ZONE_ID, { clipRevision: ++clipRevision.current });
              }, 0);
            };
            pressed.set(id, (pressed.get(id) ?? 0) + 1);
            const session = startPointerSession(event, {
              targetWindow: view,
              onLostCapture: 'continue',
              move: () => {},
              release: finish,
              cancel: finish,
            });
            sessions.add(session);
          }}
          className={`desktop-scroller desktop-scroller--${args.overflowMode}`}
          data-minimize-mode={args.minimize}
          data-testid="desktop-scroller"
        >
          <Container
            parentId={ZONE_ID}
            chrome={chrome}
            viewport={{ w: 480, h: 360 }}
            className="desktop-surface"
            {...(args.overflowMode === 'scroll' ? { scrollRef } : {})}
            affordances
          />
        </div>
        <button type="button" className="desktop-add" data-testid="add-window" onClick={addWindow}>
          Add window
        </button>
        <p className="desktop-hint">
          Click a window to raise it.{' '}
          {drag === 'false'
            ? 'Moving windows is disabled. '
            : drag === 'x'
              ? 'Drag the title bar to move a window horizontally. '
              : drag === 'y'
                ? 'Drag the title bar to move a window vertically. '
                : 'Drag the title bar to move a window. '}
          {args.minimizable &&
            (args.minimize === 'icon'
              ? 'Minimize sends the window to the icon shelf. '
              : 'Minimize rolls the window up in place. ')}
          {args.resizable && 'Drag an edge or corner to resize. '}
          {args.layer && 'The palette stays above other windows. '}
          <code>iconFrom</code> picks the corner the icons, and windows minimized to icons, line up
          from. Added windows cascade from the top-left, and with <code>wrap</code> start again
          there once the next would leave the desktop.{' '}
          {args.clamp !== 'none'
            ? 'Clamping brings win-3 back from a disconnected monitor.'
            : args.overflowMode === 'scroll'
              ? 'win-3 was left on a disconnected monitor. Scroll left to reach it.'
              : 'Clipping hides win-3. Turn on clamp to bring it back, or switch overflow to scroll.'}
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** Desktop gestures come from the strategy. Clip mode keeps pressed handles mounted. */
export const Behavior: Story<BehaviorArgs> = (args) => <BehaviorZone {...args} />;
Behavior.args = {
  drag: 'true',
  clamp: 'none',
  overflowMode: 'scroll',
  minimizable: true,
  resizable: true,
  layer: true,
  minimize: 'shade',
  iconFrom: 'bottom-left',
  wrap: true,
};
Behavior.argTypes = {
  drag: { options: ['true', 'x', 'y', 'false'], control: { type: 'radio' } },
  clamp: { options: ['none', 'bar', 'all'], control: { type: 'radio' } },
  overflowMode: { options: ['scroll', 'clip'], control: { type: 'radio' } },
  minimize: { options: ['shade', 'icon'], control: { type: 'radio' } },
  iconFrom: {
    options: ['top-left', 'bottom-left', 'top-right', 'bottom-right'],
    control: { type: 'radio' },
  },
};

const RAISE_ZONE = asNodeId('raise-desktop');

function useRaiseStore(raise: 'click' | 'focus'): Store {
  const [store] = useState(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: RAISE_ZONE,
        container: { strategyId: 'desktop', config: { raise } },
      }),
    );
    for (const { id, x, y, w, h } of WINDOWS) {
      s.registerNode(
        createNode({
          kind: 'window',
          focus: true,
          id: asNodeId(id),
          parentId: RAISE_ZONE,
          placement: { x, y },
          hints: { preferredSize: { w, h } },
          meta: { title: id },
        }),
      );
      s.showNode(asNodeId(id));
    }
    return s;
  });
  useLayoutEffect(() => {
    store.updateContainerConfig(RAISE_ZONE, { raise });
    // Click mode deliberately ignores DOM focus. Drop the last focus-mode
    // selection so focusing that window again can raise it after switching back.
    if (raise === 'click') store.blurAll();
  }, [store, raise]);
  return store;
}

function RaiseWindow({ id, title }: { id: NodeId; title: string }) {
  const [presses, setPresses] = useState(0);
  return (
    <div className="desktop-window">
      <header className="desktop-window__bar">
        <span>{title}</span>
        <button
          type="button"
          className="desktop-window__button"
          data-testid={`press-${id}`}
          aria-label={`Increment counter for ${title}`}
          aria-describedby={`press-count-${id}`}
          onClick={() => setPresses((n) => n + 1)}
        >
          {presses}
        </button>
        <span id={`press-count-${id}`} className="windease-live-region">
          {presses} {presses === 1 ? 'press' : 'presses'}
        </span>
      </header>
      <div className="desktop-window__body">{String(id)}</div>
    </div>
  );
}

const RAISE_CHROME: ChromeMap = {
  window: ({ node }) => <RaiseWindow id={node.id} title={String(node.meta?.title ?? node.id)} />,
};

function RaiseDesktop({ raise }: { raise: 'click' | 'focus' }) {
  const store = useRaiseStore(raise);
  const desktop = (
    <div
      className="desktop-demo"
      onFocusCapture={(event) => {
        if (raise !== 'click') return;
        event.stopPropagation();
        const control = event.target;
        const pane = control.closest('[data-node]');
        if (pane && control !== pane) {
          const { left, top, width, height } = control.getBoundingClientRect();
          const hit = control.ownerDocument.elementFromPoint(left + width / 2, top + height / 2);
          const coveringPane = hit?.closest('[data-node]');
          if (
            coveringPane &&
            coveringPane !== pane &&
            coveringPane.parentElement === pane.parentElement
          ) {
            const id = pane.getAttribute('data-node');
            if (id) {
              store.raise(asNodeId(id));
              // Reordering the window can leave the browser's focus on the body.
              const doc = control.ownerDocument;
              doc.defaultView?.requestAnimationFrame(() => {
                if (
                  control instanceof HTMLElement &&
                  control.isConnected &&
                  doc.activeElement === doc.body
                )
                  control.focus({ preventScroll: true });
              });
            }
          }
        }
      }}
    >
      <Container
        parentId={RAISE_ZONE}
        chrome={RAISE_CHROME}
        viewport={{ w: 480, h: 360 }}
        className="windease-zone"
      />
    </div>
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <FocusProvider>{desktop}</FocusProvider>
        <p className="desktop-hint">
          {raise === 'click'
            ? 'Click a window to raise it. Tabbing to a covered counter also raises its window.'
            : 'Focus a window, by pointer or Tab, to raise it.'}
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** No host code raises these windows: the zone's `raise` config does, on focus or on click. */
export const RaisePolicy: Story<{ raise: 'click' | 'focus' }> = (args) => (
  <RaiseDesktop {...args} />
);
RaisePolicy.args = { raise: 'click' };
RaisePolicy.argTypes = { raise: { options: ['click', 'focus'], control: { type: 'radio' } } };

const FIT_ZONE = asNodeId('fit-desktop');
const FIT_VIEWPORT = { w: 1024, h: 768 };
const FIT_MIN_SCALE = 0.25;
const FIT_MAX_SCALE = 4;
const FIT_STRIP = asNodeId('fit-strip');
const FIT_PANES = ['pane-1', 'pane-2', 'pane-3'];

const FIT_STRATEGIES = { desktop: desktopStrategy() as never, strip: stripStrategy as never };

interface FitArgs {
  fit: 'contain' | 'width' | 'pan';
  frameWidth: number;
}

function useFitStore(): Store {
  return useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: FIT_ZONE,
        lock: { accept: true },
        container: {
          strategyId: 'desktop',
          config: { drag: true, clamp: 'bar', handleSize: BAR_HEIGHT, raise: 'click' },
        },
      }),
    );
    s.registerNode(
      createNode({
        kind: 'window',
        focus: true,
        id: asNodeId('fit-notes'),
        parentId: FIT_ZONE,
        placement: { x: 48, y: 48 },
        hints: { preferredSize: { w: 320, h: 220 } },
        meta: { title: 'Notes' },
      }),
    );
    // A window that is itself a container: its panes sit in a strip whose seams
    // and drags run inside the desktop's scale.
    s.registerNode(
      createNode({
        kind: 'strip-window',
        id: FIT_STRIP,
        parentId: FIT_ZONE,
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        placement: { x: 400, y: 200 },
        hints: { preferredSize: { w: 540, h: 320 } },
        meta: { title: 'Panes' },
      }),
    );
    for (const id of [asNodeId('fit-notes'), FIT_STRIP]) s.showNode(id);
    for (const pane of FIT_PANES) {
      s.registerNode(
        createNode({
          kind: 'pane',
          focus: true,
          id: asNodeId(pane),
          parentId: FIT_STRIP,
          meta: { title: pane },
        }),
      );
      s.showNode(asNodeId(pane));
    }
    return s;
  }, []);
}

const PANE_CHROME: ChromeMap = {
  pane: ({ node }) => (
    <DragHandle nodeId={node.id} className="fit-pane">
      {String(node.meta?.title ?? node.id)}
    </DragHandle>
  ),
};

const FIT_CHROME: ChromeMap = {
  window: ({ node }) => (
    <div className="desktop-window">
      <header className="desktop-window__bar">
        <span>{String(node.meta?.title ?? node.id)}</span>
      </header>
      <div className="desktop-window__body">Drag my title bar.</div>
    </div>
  ),
  'strip-window': ({ node }) => (
    <div className="desktop-window">
      <header className="desktop-window__bar">
        <span>{String(node.meta?.title ?? node.id)}</span>
      </header>
      <div className="fit-strip-body">
        <Container parentId={node.id} chrome={PANE_CHROME} affordances settleMs={0} />
      </div>
    </div>
  ),
};

function FitFrame({ fit, frameWidth }: FitArgs) {
  const drag = useDragController();
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 0.5 });
  const frameRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const frame = frameRef.current;
    if (fit !== 'pan' || !frame) return;
    const handles = new Map<number, Element>();
    const prune = () => {
      for (const [id, handle] of handles) {
        if (!handle.isConnected || !handle.hasPointerCapture(id)) handles.delete(id);
      }
    };
    const blur = () => handles.clear();
    const press = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const handle = event.target.closest('div[data-affordance-hit]');
      prune();
      if (handle) handles.set(event.pointerId, handle);
    };
    const release = (event: PointerEvent) => {
      handles.delete(event.pointerId);
    };
    // The frame handles its wheel gestures without scrolling or scaling the page.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      prune();
      if (drag.state() !== null || handles.size > 0) return;
      const mode = event.deltaMode;
      const line =
        mode === WheelEvent.DOM_DELTA_LINE
          ? Number.parseFloat(getComputedStyle(frame).lineHeight) || 16
          : 1;
      const dx = event.deltaX * (mode === WheelEvent.DOM_DELTA_PAGE ? frame.clientWidth : line);
      const dy = event.deltaY * (mode === WheelEvent.DOM_DELTA_PAGE ? frame.clientHeight : line);
      if (event.ctrlKey || event.metaKey) {
        const rect = frame.getBoundingClientRect();
        const anchor = {
          x: event.clientX - rect.left - frame.clientLeft + frame.scrollLeft,
          y: event.clientY - rect.top - frame.clientTop + frame.scrollTop,
        };
        setView((current) => {
          const scale = Math.min(
            FIT_MAX_SCALE,
            Math.max(FIT_MIN_SCALE, current.scale * Math.exp(-dy / 200)),
          );
          return scale === current.scale
            ? current
            : zoomView(current, anchor, scale / current.scale);
        });
      } else {
        setView((current) => ({ ...current, x: current.x - dx, y: current.y - dy }));
      }
    };
    const document = frame.ownerDocument;
    frame.addEventListener('pointerdown', press, true);
    frame.addEventListener('wheel', wheel, { passive: false });
    document.defaultView?.addEventListener('blur', blur);
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    return () => {
      frame.removeEventListener('pointerdown', press, true);
      frame.removeEventListener('wheel', wheel);
      document.defaultView?.removeEventListener('blur', blur);
      document.removeEventListener('pointerup', release, true);
      document.removeEventListener('pointercancel', release, true);
    };
  }, [drag, fit]);
  return (
    <div
      ref={frameRef}
      className={`fit-frame fit-frame--${fit}`}
      style={{ width: frameWidth }}
      data-testid="fit-frame"
    >
      <Container
        parentId={FIT_ZONE}
        chrome={FIT_CHROME}
        viewport={FIT_VIEWPORT}
        className="desktop-surface"
        affordances
        {...(fit === 'pan' ? { view } : { fit })}
      />
    </div>
  );
}

function FitDesktop({ fit, frameWidth }: FitArgs) {
  const store = useFitStore();
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={FIT_STRATEGIES}>
        <DragProvider>
          <FitFrame fit={fit} frameWidth={frameWidth} />
        </DragProvider>
        <p className="desktop-hint">
          A 1024×768 desktop scaled into a {frameWidth}px frame. Drag a window by its title bar, a
          seam between the panes, or a pane by its label onto another spot: each follows the
          pointer. Under <code>pan</code>, the wheel pans and Ctrl-wheel zooms. A trackpad pinch
          zooms when it sends Ctrl-wheel.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** A designed-size desktop fitted into a smaller frame by `fit`; every gesture keeps working. */
export const Fit: Story<FitArgs> = (args) => <FitDesktop {...args} />;
Fit.args = { fit: 'contain', frameWidth: 512 };
Fit.argTypes = {
  fit: { options: ['contain', 'width', 'pan'], control: { type: 'radio' } },
  frameWidth: { control: { type: 'range', min: 256, max: 1024, step: 16 } },
};

/** A narrow utility window keeps a draggable title between its resize handles. */
export const NarrowWindow: Story = () => {
  const [store] = useState(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE_ID,
        container: {
          strategyId: 'desktop',
          config: { drag: true, resizable: true, handleSize: 6 },
        },
      }),
    );
    const id = asNodeId('narrow-window');
    s.registerNode(
      createNode({
        kind: 'window',
        id,
        parentId: ZONE_ID,
        placement: { x: 56, y: 45 },
        hints: { preferredSize: { w: 12, h: 80 } },
      }),
    );
    s.showNode(id);
    return s;
  });
  const chrome: ChromeMap = {
    window: () => <div className="desktop-window" />,
  };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE_ID}
          chrome={chrome}
          viewport={{ w: 300, h: 180 }}
          className="desktop-surface"
          affordances
        />
      </StrategyRegistryProvider>
    </Provider>
  );
};

export const ScopedFitStyles: Story = () => {
  const [store] = useState(() => {
    const next = new Store();
    for (const id of [
      'physical-margin',
      'logical-margin',
      'local-margin',
      'font-margin',
      'scoped-edges',
      'origin',
      'no-transform',
    ]) {
      next.registerNode(
        createNode({ id: asNodeId(id), container: { strategyId: 'desktop', config: {} } }),
      );
    }
    return next;
  });
  const inherited = { '--fitted-margin': '8px 16px', '--pivot': 'right bottom' };
  const local = { '--gutter': '12px', marginLeft: 'var(--gutter)' };
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={inherited as React.CSSProperties}>
          <Container
            parentId={asNodeId('physical-margin')}
            viewport={{ w: 400, h: 100 }}
            fit="width"
            style={{ margin: 'var(--fitted-margin)', marginInlineStart: 6 }}
          />
          <Container
            parentId={asNodeId('logical-margin')}
            viewport={{ w: 400, h: 100 }}
            fit="width"
            style={{ marginInline: 'var(--fitted-margin)' }}
          />
          <Container
            parentId={asNodeId('local-margin')}
            viewport={{ w: 400, h: 100 }}
            fit="width"
            style={local}
          />
          <Container
            parentId={asNodeId('font-margin')}
            viewport={{ w: 400, h: 100 }}
            fit="width"
            style={{ fontSize: 24, marginLeft: 'calc(2em + 4px)' }}
          />
          <style>{`
            .scoped-edges { --gutter: 12px; }
            .scoped-edges:hover { --gutter: 24px; }
            .scoped-edges:focus-within { --gutter: 32px; }
            .scoped-edges:active { --gutter: 40px; }
          `}</style>
          <Container
            parentId={asNodeId('scoped-edges')}
            className="scoped-edges"
            viewport={{ w: 400, h: 100 }}
            fit="width"
            style={{
              position: 'relative',
              insetInlineStart: 'var(--gutter)',
              margin: '8px /* block */ 16px',
              marginInlineStart: '4ch',
              fontFamily: 'monospace',
              fontSize: 24,
            }}
            overlay={<button type="button">Focus scoped edges</button>}
          />
          <Container
            parentId={asNodeId('origin')}
            viewport={{ w: 400, h: 100 }}
            view={{ x: 0, y: 0, scale: 2 }}
            style={{ transform: 'rotate(10deg)', transformOrigin: 'var(--pivot)' }}
          />
          <Container
            parentId={asNodeId('no-transform')}
            viewport={{ w: 400, h: 100 }}
            view={{ x: 0, y: 0, scale: 2 }}
            style={{ transform: 'var(--panel-transform, none)' }}
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

export const OverflowCascade: Story = () => {
  const shadow = new URLSearchParams(window.location.search).has('shadow');
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [store] = useState(() => {
    const next = new Store();
    const id = asNodeId('cascade-desktop');
    next.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'desktop', config: {} } }),
    );
    next.registerNode(
      createNode({
        kind: 'window',
        id: asNodeId('cascade-window'),
        parentId: id,
        placement: { x: -80, y: 0 },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    next.showNode(asNodeId('cascade-window'));
    return next;
  });
  const desktop = (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
        <style>{`
          * { margin: 0; }
          .cascade-flush .cascade-desktop { margin-left: 0; }
          .cascade-desktop { transition: opacity 20s linear; }
          .cascade-desktop.cascade-all { transition: all 20s linear; }
          .cascade-desktop.animated-margin { transition: margin-left 200ms, opacity 20s linear; }
        `}</style>
        <button
          type="button"
          onClick={() => store.setPlacement(asNodeId('cascade-window'), 'x', -40)}
        >
          Shrink leading overflow
        </button>
        <div ref={scroller} data-testid="cascade-scroller" style={{ width: 200, overflow: 'auto' }}>
          <Container
            parentId={asNodeId('cascade-desktop')}
            viewport={{ w: 200, h: 100 }}
            chrome={{}}
            scrollRef={scroller}
            className="cascade-desktop"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
  return shadow ? (
    <div
      ref={(element) => {
        if (element && !root) setRoot(element.shadowRoot ?? element.attachShadow({ mode: 'open' }));
      }}
      data-testid="cascade-shadow"
    >
      {root && createPortal(desktop, root)}
    </div>
  ) : (
    desktop
  );
};

export const ViewCascade: Story = () => {
  const [large, setLarge] = useState(false);
  const [store] = useState(() => {
    const next = new Store();
    for (const mode of ['animation', 'important', 'inherit', 'transition']) {
      for (const fitted of ['fit', 'view']) {
        next.registerNode(
          createNode({
            id: asNodeId(`cascade-view-${mode}-${fitted}`),
            container: { strategyId: 'desktop', config: {} },
          }),
        );
      }
    }
    return next;
  });
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <style>{`
          @keyframes cascade-entrance { from { transform: translateY(4px); } to { transform: translateY(16px); } }
          .view-animation { animation: cascade-entrance 2s linear infinite alternate; }
          .view-important { transform: rotate(10deg) !important; }
          .view-inherit-parent > div { transform: inherit; }
          .view-transition { transform: rotate(10deg); transition: transform 400ms linear; }
        `}</style>
        <button type="button" onClick={() => setLarge(true)}>
          Increase view scale
        </button>
        {['animation', 'important', 'inherit', 'transition'].flatMap((mode) =>
          ['fit', 'view'].flatMap((fit) =>
            [false, true].map((preset) => {
              const id = asNodeId(`cascade-view-${mode}-${fit}${preset ? '-zone' : ''}`);
              const scale = mode === 'transition' && !large ? 1.5 : 2;
              const props = {
                className: `view-${mode}`,
                viewport: { w: 100, h: 50 },
                ...(fit === 'fit' ? { fit: 'width' as const } : { view: { x: 20, y: 6, scale } }),
                ...(mode === 'inherit' ? { style: { transform: 'inherit' } } : {}),
              };
              return (
                <div
                  key={id}
                  className={mode === 'inherit' ? 'view-inherit-parent' : undefined}
                  style={{
                    width: 100 * scale,
                    height: 110,
                    transform: mode === 'inherit' ? 'rotate(10deg)' : undefined,
                  }}
                >
                  {preset ? (
                    <Zone id={id} strategyId="desktop" {...props} />
                  ) : (
                    <Container parentId={id} {...props} />
                  )}
                </div>
              );
            }),
          ),
        )}
      </StrategyRegistryProvider>
    </Provider>
  );
};

/** A nested desktop whose leading margin is sometimes supplied by a theme token. */
export const PanelOverflowScope: Story = () => {
  const [gaps, setGaps] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  return (
    <Provider>
      <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
        <button type="button" onClick={() => setGaps(!gaps)}>
          Toggle margin token
        </button>
        <Zone hints={{ render: 'flow' }}>
          <div
            ref={scroller}
            data-testid="panel-scroller"
            style={{
              width: 200,
              height: 100,
              overflow: 'auto',
              ...(gaps ? { '--gaps': '0px' } : {}),
            }}
          >
            <Panel
              id={asNodeId('panel-desktop')}
              container={{ strategyId: 'desktop' }}
              scrollRef={scroller}
              style={{ direction: 'rtl', marginInline: 'var(--gaps)' }}
            >
              <Panel
                id={asNodeId('panel-window')}
                placement={{ x: -80, y: 0 }}
                hints={{ preferredSize: { w: 50, h: 50 } }}
              >
                Window
              </Panel>
            </Panel>
          </div>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
};
