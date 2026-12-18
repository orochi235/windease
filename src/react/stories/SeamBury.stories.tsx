export default { title: 'Seam bury' };

import type { Story } from '@ladle/react';
import { type RefObject, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { asNodeId, createNode, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  Provider,
  StrategyRegistryProvider,
  useChildren,
} from '../index.js';
import '../styles.css';
import './seam-bury.css';

const STRATEGIES = { strip: stripStrategy as never };

const ROOT = asNodeId('workbench');
const PANE_W = 240;
const PANE_MIN_W = 80;
const GAP = 8;
const PADDING = 8;
/** Sized so the three panes start at exactly `PANE_W`: strip sizes a pane with
 *  no declared size to its floor, and a fixture that starts pinned arms at once. */
const VIEWPORT = { w: 3 * PANE_W + 2 * GAP + 2 * PADDING, h: 240 };

const PANES: Array<{ id: string; title: string; lockDestroy?: true }> = [
  { id: 'editor', title: 'Editor' },
  { id: 'preview', title: 'Preview' },
  { id: 'console', title: 'Console', lockDestroy: true },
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
        hints: { minSize: { w: PANE_MIN_W, h: 0 } },
        meta: { title: pane.title },
        ...(pane.lockDestroy ? { lock: { destroy: true } } : {}),
      }),
    );
    s.showNode(id);
  }
  return s;
}

function Readout() {
  const children = useChildren(ROOT);
  return (
    <p className="sj-readout">
      Still open:{' '}
      <span className="sj-readout__value" data-testid="sj-readout">
        {children.length === 0
          ? '(nothing)'
          : children.map((n) => String(n.meta?.title ?? n.id)).join(', ')}
      </span>
    </p>
  );
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="sj-panel">
      <header className="sj-panel__title">{String(node.meta?.title ?? node.id)}</header>
      {node.lock?.destroy ? (
        <p className="sj-panel__note">
          Destroy-locked. Its seam still resizes down to the floor, but the gesture never arms.
        </p>
      ) : (
        <p className="sj-panel__note">Floor: {PANE_MIN_W}px.</p>
      )}
    </div>
  ),
};

export const DestroyOnOvershoot: Story = () => {
  const store = useMemo(() => makeStore(), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="sj-frame">
          <Container
            parentId={ROOT}
            chrome={chrome}
            viewport={VIEWPORT}
            affordances
            className="windease-zone sj-zone"
          />
        </div>
        <Readout />
        <div className="sj-prose">
          <p>
            Drag the seam between <b>Editor</b> and <b>Preview</b> to the right. Preview shrinks to
            its 80px floor and the seam stops — push more than 24px beyond it and the gesture arms:
            Preview is hatched and the seam thickens. Release there and Preview is closed. Back off
            to 24px or less, or press <kbd>Escape</kbd> mid-drag, and nothing is destroyed.
          </p>
          <p>
            From the keyboard: <kbd>Tab</kbd> to the seam between <b>Editor</b> and <b>Preview</b>,
            then press <kbd>→</kbd> past Preview's floor until the seam arms. <kbd>Enter</kbd>{' '}
            closes Preview. Press <kbd>Escape</kbd> or <kbd>←</kbd> to back out. <kbd>End</kbd> goes
            to the far edge without arming, but leaves a seam that is already armed as it is.
          </p>
          <p>
            <b>Console</b> is destroy-locked, so pushing the seam on its left toward Console stops
            at the floor. Pushing the same seam toward Preview can still close Preview.
          </p>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const HIDE_ROOT = asNodeId('hide-workbench');
const HIDE_VIEWPORT = { w: 800, h: 240 };
const HIDE_PANES: Array<{ id: string; title: string; w?: number }> = [
  { id: 'hide-sidebar', title: 'Sidebar', w: 200 },
  { id: 'hide-editor', title: 'Editor' },
  { id: 'hide-outline', title: 'Outline', w: 180 },
];
const HIDE_MIN_W = 120;

function makeHideStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: HIDE_ROOT,
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: {
          axis: 'x',
          gap: GAP,
          padding: PADDING,
          fill: true,
          resizeMode: 'neighbor',
          overshoot: 'hide',
        },
      },
    }),
  );
  for (const pane of HIDE_PANES) {
    const id = asNodeId(pane.id);
    s.registerNode(
      createNode({
        id,
        kind: 'panel',
        focus: true,
        parentId: HIDE_ROOT,
        ...(pane.w ? { placement: { size: { w: pane.w } } } : {}),
        hints: { minSize: { w: HIDE_MIN_W, h: 0 } },
        meta: { title: pane.title },
      }),
    );
    s.showNode(id);
  }
  return s;
}

/** Each pane's lifecycle state, as a string that changes when any of them does. */
function useLifecycles(store: Store): string {
  return useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () =>
      store
        .getChildren(HIDE_ROOT)
        .map((n) => `${n.id}:${n.lifecycle.state}`)
        .join('|'),
  );
}

/** The seam on either side of a pane: its own, or for the last pane in the row
 *  the one named after the visible pane before it. */
function seamBeside(store: Store, frame: HTMLElement, id: string): HTMLElement | null {
  const shown = store
    .getChildren(HIDE_ROOT)
    .filter((n) => n.lifecycle.state !== 'hidden')
    .map((n) => String(n.id));
  const before = shown[shown.indexOf(id) - 1];
  const seamAfter = (pane: string) =>
    frame.querySelector<HTMLElement>(`[data-affordance-hit="resize-x-${pane}"]`);
  return seamAfter(id) ?? (before === undefined ? null : seamAfter(before));
}

function HiddenPanes({ store, frame }: { store: Store; frame: RefObject<HTMLDivElement | null> }) {
  const readout = useRef<HTMLSpanElement>(null);
  const show = (id: string, button: HTMLButtonElement) => {
    const doc = button.ownerDocument;
    const wasFocused = doc.activeElement === button;
    store.showNode(asNodeId(id));
    const fallback = readout.current;
    if (!wasFocused || !fallback) return;
    fallback.focus({ preventScroll: true });
    doc.defaultView?.requestAnimationFrame(() => {
      if (doc.activeElement !== fallback) return;
      if (frame.current) seamBeside(store, frame.current, id)?.focus({ preventScroll: true });
    });
  };
  const hidden = useLifecycles(store)
    .split('|')
    .filter((entry) => entry.endsWith(':hidden'))
    .map((entry) => entry.slice(0, entry.lastIndexOf(':')));
  return (
    <p className="sj-readout">
      Hidden:{' '}
      <span className="sj-readout__value" data-testid="sj-hidden" ref={readout} tabIndex={-1}>
        {hidden.length === 0 ? '(nothing)' : hidden.join(', ')}
      </span>{' '}
      {hidden.map((id) => (
        <button
          key={id}
          type="button"
          data-testid={`sj-show-${id}`}
          onClick={(event) => show(id, event.currentTarget)}
        >
          Show {String(store.getNode(asNodeId(id))?.meta?.title ?? id)}
        </button>
      ))}
    </p>
  );
}

const hideChrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="sj-panel">
      <header className="sj-panel__title">{String(node.meta?.title ?? node.id)}</header>
      <p className="sj-panel__note">Floor: {HIDE_MIN_W}px.</p>
    </div>
  ),
};

/**
 * `overshoot: 'hide'`: a seam pushed past a pane's floor hides the pane
 * rather than destroying it, the way VS Code closes a sidebar dragged shut.
 */
export const HideOnOvershoot: Story = () => {
  const store = useMemo(() => makeHideStore(), []);
  const frame = useRef<HTMLDivElement>(null);
  const [turned, setTurned] = useState(false);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <label className="sj-readout">
          <input
            type="checkbox"
            data-testid="sj-turn"
            checked={turned}
            onChange={(event) => setTurned(event.currentTarget.checked)}
          />{' '}
          Turn the frame a quarter
        </label>
        <div className={turned ? 'sj-frame sj-frame--turned' : 'sj-frame'} ref={frame}>
          <Container
            parentId={HIDE_ROOT}
            chrome={hideChrome}
            viewport={HIDE_VIEWPORT}
            affordances
            className="windease-zone sj-zone"
          />
        </div>
        <HiddenPanes store={store} frame={frame} />
        <div className="sj-prose">
          <p>
            Drag the seam right of <b>Sidebar</b> to the left. Sidebar stops at its {HIDE_MIN_W}px
            floor. Push more than 24px beyond it to arm the gesture, then release to hide it. Editor
            takes the space. Press <b>Show Sidebar</b> and it comes back at the width it had before
            the drag.
          </p>
          <p>
            From the keyboard: <kbd>Tab</kbd> to the seam, <kbd>←</kbd> past the floor until it
            arms, then <kbd>Enter</kbd>.
          </p>
          <p>
            <b>Turn the frame a quarter</b> and the row runs down the page. Drag a seam down or up,
            the way it now lies, and it follows the pointer.
          </p>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};
