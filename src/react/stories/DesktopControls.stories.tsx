export default { title: 'Desktop Controls' };

import type { Story } from '@ladle/react';
import {
  type CSSProperties,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  asNodeId,
  createNode,
  type DesktopControl,
  desktopStrategy,
  type NodeId,
  type Rect,
  Store,
} from '../../index.js';
import { DEFAULT_EDGE_SIZE } from '../../layout/desktop/config.js';
import { type ChromeMap, Container, Provider, StrategyRegistryProvider } from '../index.js';
import './desktop.css';
import './desktop-controls.css';
import './windease.css';

type Box = Pick<Rect, 'x' | 'y' | 'w' | 'h'>;

function subtractWindow(rect: Box, window: Box): Box[] {
  const left = Math.max(rect.x, window.x);
  const top = Math.max(rect.y, window.y);
  const right = Math.min(rect.x + rect.w, window.x + window.w);
  const bottom = Math.min(rect.y + rect.h, window.y + window.h);
  if (left >= right || top >= bottom) return [rect];
  return [
    { ...rect, h: top - rect.y },
    { ...rect, y: bottom, h: rect.y + rect.h - bottom },
    { x: rect.x, y: top, w: left - rect.x, h: bottom - top },
    { x: right, y: top, w: rect.x + rect.w - right, h: bottom - top },
  ].filter(({ w, h }) => w > 0 && h > 0);
}

/** A control is painted as a centered round light, smaller than the square that takes the press. */
const LIGHT_SIZE = 12;
const LIGHT_SHARE = 0.75;
const LIGHT_STYLE = {
  '--stoplight-size': `${LIGHT_SIZE}px`,
  '--stoplight-share': `${LIGHT_SHARE * 100}%`,
} as CSSProperties;

/** Whether any of `parts` shows some of the light painted in `button`. */
function showsLight(parts: Box[], button: Box): boolean {
  const radius = Math.min(LIGHT_SIZE, button.w * LIGHT_SHARE) / 2;
  const cx = button.x + button.w / 2;
  const cy = button.y + button.h / 2;
  return parts.some(({ x, y, w, h }) => {
    const dx = cx - Math.min(Math.max(cx, x), x + w);
    const dy = cy - Math.min(Math.max(cy, y), y + h);
    return Math.hypot(dx, dy) < radius;
  });
}

const desktop = desktopStrategy();
const STRATEGIES = {
  desktop: {
    ...desktop,
    layout(input: Parameters<typeof desktop.layout>[0]) {
      const result = desktop.layout(input);
      const { w, h } = input.container;
      return {
        ...result,
        affordances: result.affordances.filter(({ childId, kind, rect }) => {
          const x = Math.max(0, rect.x);
          const y = Math.max(0, rect.y);
          const visible = {
            x,
            y,
            w: Math.min(w, rect.x + rect.w) - x,
            h: Math.min(h, rect.y + rect.h) - y,
          };
          if (visible.w <= 0 || visible.h <= 0) return false;
          let uncovered: Box[] = [visible];
          const shows = () => kind !== 'click' || showsLight(uncovered, rect);
          const owner = childId === undefined ? undefined : result.placements.get(childId);
          if (!owner) return shows();
          for (const window of result.placements.values()) {
            if (window.z <= owner.z) continue;
            uncovered = uncovered.flatMap((part) => subtractWindow(part, window));
            if (uncovered.length === 0) return false;
          }
          return shows();
        }),
      };
    },
  } as never,
};
const ZONE = asNodeId('controls-desktop');
const BAR = 26;

/** What the host does with a close request: the strategy only asks. */
type CloseAction = 'hide' | 'unregister' | 'confirm';

interface Args {
  close: boolean;
  minimize: boolean;
  zoom: boolean;
  side: 'start' | 'end';
  onClose: CloseAction;
}

const WINDOWS = [
  { id: 'notes', x: 24, y: 24, w: 200, h: 140 },
  { id: 'mail', x: 150, y: 110, w: 220, h: 150 },
  // Draws no controls of its own: `placement.controls: []` under a config that has them.
  { id: 'palette', x: 330, y: 30, w: 130, h: 100, controls: [] as DesktopControl[] },
];

function controlsOf(args: Args): DesktopControl[] {
  const all = ['close', 'minimize', 'zoom'] as const;
  return all.filter((c) => args[c]);
}

function addWindow(s: Store, w: (typeof WINDOWS)[number]) {
  const placement: Record<string, unknown> = { x: w.x, y: w.y };
  if (w.controls) placement.controls = w.controls;
  s.registerNode(
    createNode({
      kind: 'window',
      focus: true,
      id: asNodeId(w.id),
      parentId: ZONE,
      placement,
      hints: { preferredSize: { w: w.w, h: w.h }, minSize: { w: 120, h: 60 } },
      meta: { title: w.id },
    }),
  );
  s.showNode(asNodeId(w.id));
}

function useControlsStore(args: Args): Store {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE,
        container: { strategyId: 'desktop', config: { raise: 'click' } },
      }),
    );
    for (const w of WINDOWS) addWindow(s, w);
    return s;
  }, []);
  const controls = controlsOf(args);
  const key = `${controls.join(',')}|${args.side}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: key is the config's value identity.
  useLayoutEffect(() => {
    store.updateContainerConfig(ZONE, {
      handleSize: BAR,
      drag: true,
      resizable: true,
      clamp: 'bar',
      controls,
      controlsSide: args.side,
    });
    for (const node of store.getChildren(ZONE)) {
      const placement = node.membership?.placement;
      const lights = (placement?.controls as DesktopControl[] | undefined) ?? controls;
      if (
        placement?.minimized === true &&
        !lights.includes('minimize') &&
        !lights.includes('zoom')
      ) {
        store.patchPlacement(node.id, { minimized: undefined });
      }
    }
  }, [store, key]);
  return store;
}

/** Draws the title beside the controls painted by the affordance buttons. */
function chrome(controls: DesktopControl[], side: Args['side']): ChromeMap {
  return {
    window: ({ node }) => {
      const own = node.membership?.placement.controls as DesktopControl[] | undefined;
      const lights = own ?? controls;
      const title = String(node.meta?.title ?? node.id);
      const edge = node.membership?.placement.minimized === true ? 0 : DEFAULT_EDGE_SIZE;
      const inset = 2 * edge + lights.length * (BAR - edge);
      return (
        <div className="desktop-window">
          <header
            className={`desktop-window__bar stoplights-bar stoplights-bar--${side}`}
            style={side === 'start' ? { paddingLeft: inset } : { paddingRight: inset }}
          >
            <span className="stoplights-title">{title}</span>
          </header>
          <div className="desktop-window__body">{String(node.id)}</div>
        </div>
      );
    },
  };
}

function ControlsDesktop(args: Args) {
  const store = useControlsStore(args);
  const [hidden, setHidden] = useState<NodeId[]>([]);
  const [gone, setGone] = useState<NodeId[]>([]);
  const [confirming, setConfirming] = useState<NodeId | null>(null);
  const pending = useRef<NodeId | null>(null);
  const desktop = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const question = useId();
  const moveFocus = useRef<{ id: NodeId; target: 'close' | 'reopen' } | null>(null);
  const action = args.onClose;

  useEffect(() => {
    if (action !== 'confirm' && pending.current !== null) {
      moveFocus.current = { id: pending.current, target: 'close' };
      pending.current = null;
      setConfirming(null);
    }
    return store.events.on('node.closeRequested', ({ id }) => {
      if (pending.current !== null) return;
      if (action === 'confirm') {
        pending.current = id;
        setConfirming(id);
      } else {
        const root = desktop.current;
        const active = root?.ownerDocument.activeElement;
        if (active?.getAttribute('data-affordance-hit') === `desktop:close:${id}`) {
          moveFocus.current = { id, target: 'reopen' };
        }
        if (action === 'hide') {
          store.hideNode(id);
          setHidden((h) => [...h, id]);
        } else {
          store.unregisterNode(id);
          setGone((g) => [...g, id]);
        }
      }
    });
  }, [store, action]);

  useLayoutEffect(() => {
    const popup = dialog.current;
    if (confirming === null || popup === null) return;
    popup.showModal();
    cancel.current?.focus();
    return () => popup.close();
  }, [confirming]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: these states commit the controls that receive focus.
  useLayoutEffect(() => {
    const handoff = moveFocus.current;
    const root = desktop.current;
    if (!handoff || !root) return;
    moveFocus.current = null;
    const selector =
      handoff.target === 'close'
        ? `[data-affordance-hit="desktop:close:${handoff.id}"]`
        : `[data-testid="reopen-${handoff.id}"]`;
    function focusTarget() {
      const control =
        root?.querySelector<HTMLElement>(selector) ??
        (handoff?.target === 'close'
          ? root?.querySelector<HTMLElement>(`[data-affordance-hit="desktop:drag:${handoff.id}"]`)
          : undefined);
      if (!control) return false;
      control.focus({ preventScroll: true });
      return true;
    }
    if (focusTarget()) return;
    // A restored window's affordance can arrive with its next layout.
    const view = root.ownerDocument.defaultView;
    if (view === null) return;
    const frame = view.requestAnimationFrame(() => {
      if (!focusTarget()) root.focus({ preventScroll: true });
    });
    return () => view.cancelAnimationFrame(frame);
  }, [confirming, hidden, gone]);

  const answer = (id: NodeId, close: boolean) => {
    pending.current = null;
    moveFocus.current = { id, target: close ? 'reopen' : 'close' };
    setConfirming(null);
    if (close) {
      store.hideNode(id);
      setHidden((h) => [...h, id]);
    }
  };
  const reopen = (id: NodeId, focused: boolean) => {
    if (focused) moveFocus.current = { id, target: 'close' };
    if (gone.includes(id)) {
      const w = WINDOWS.find((x) => x.id === id);
      if (w) addWindow(store, w);
      setGone((g) => g.filter((x) => x !== id));
    } else {
      store.showNode(id);
      setHidden((h) => h.filter((x) => x !== id));
    }
    store.raise(id);
  };

  const controls = controlsOf(args);
  const map = chrome(controls, args.side);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div ref={desktop} tabIndex={-1}>
          <div className="desktop-scroller stoplights-viewport" style={LIGHT_STYLE}>
            <Container
              parentId={ZONE}
              chrome={map}
              viewport={{ w: 480, h: 360 }}
              className="desktop-surface"
              affordances
            />
          </div>
          {confirming !== null ? (
            <dialog
              ref={dialog}
              className="stoplights-confirm"
              data-testid={`confirm-${confirming}`}
              aria-labelledby={question}
              onKeyDown={(event) => {
                if (event.key !== 'Tab') return;
                event.preventDefault();
                const next = event.target === cancel.current ? confirm.current : cancel.current;
                next?.focus();
              }}
              onCancel={(event) => {
                event.preventDefault();
                answer(confirming, false);
              }}
            >
              <p id={question}>
                Close {String(store.truth.getNode(confirming)?.meta?.title ?? confirming)}?
              </p>
              <button ref={confirm} type="button" onClick={() => answer(confirming, true)}>
                Close
              </button>{' '}
              <button ref={cancel} type="button" onClick={() => answer(confirming, false)}>
                Cancel
              </button>
            </dialog>
          ) : null}
          <div className="stoplights-closed">
            {[...hidden, ...gone].map((id) => (
              <button
                key={id}
                type="button"
                data-testid={`reopen-${id}`}
                onClick={(event) =>
                  reopen(
                    id,
                    event.currentTarget.ownerDocument.activeElement === event.currentTarget,
                  )
                }
              >
                Reopen {id}
              </button>
            ))}
          </div>
        </div>
        <p className="desktop-hint">
          <code>controls</code> lists the boxes each title bar carries and <code>controlsSide</code>{' '}
          the end they sit at; this story paints each control as a light. Close only asks: the story
          answers <code>node.closeRequested</code> by hiding, unregistering, or asking first, as{' '}
          <code>onClose</code> says. Zoom fills the desktop, and a second press or a drag of the
          title bar puts the window back. The palette sets <code>placement.controls: []</code>, so
          it carries none.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** Close, minimize and zoom boxes from `desktopStrategy`'s `controls` config. */
export const WindowControls: Story<Args> = (args) => <ControlsDesktop {...args} />;
WindowControls.args = {
  close: true,
  minimize: true,
  zoom: true,
  side: 'start',
  onClose: 'hide',
};
WindowControls.argTypes = {
  side: { options: ['start', 'end'], control: { type: 'radio' } },
  onClose: { options: ['hide', 'unregister', 'confirm'], control: { type: 'radio' } },
};
