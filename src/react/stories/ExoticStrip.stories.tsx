export default { title: 'Exotic / Strip' };

import type { Story } from '@ladle/react';
import {
  createContext,
  type KeyboardEvent,
  type RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { asNodeId, type Node, stripStrategy } from '../../index.js';
import { type Preset, presetNodes, presetToStore } from '../../nuts/preset.js';
import { PRESETS } from '../../nuts/strip-scenarios/index.js';
import { BLENDER_PRESETS } from '../../nuts/strip-scenarios/presets/blender.js';
import { followBlenderMerges } from '../../nuts/strip-scenarios/presets/blender-merge.js';
import {
  type ChromeMap,
  Container,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useChildren,
  useStore,
} from '../index.js';
import '../styles.css';
import './exotic-strip.css';
import { PresetInfo } from './PresetInfo.js';
import { PresetPicker, usePresetPick } from './PresetPicker.js';
import { PresetStyle, presetClass, withMetaClass } from './PresetStyle.js';
import { PresetCode } from './presetCode.js';
import { useRevealSelectedTab } from './tab-reveal.js';

const STRATEGIES = { strip: stripStrategy as never };

const titleOf = (node: Node) => String(node.meta?.title ?? node.id);

const FirefoxTabSelection = createContext<{
  selected: string | undefined;
  select: (id: string) => void;
  navigate: (id: string, event: KeyboardEvent<HTMLButtonElement>) => void;
} | null>(null);

function Pane({ node }: { node: Node }) {
  const tabs = useContext(FirefoxTabSelection);
  const className = withMetaClass('xs-pane', node);
  const testId = `xs-pane-${node.id}`;
  if (tabs) {
    return (
      <button
        type="button"
        className={className}
        data-testid={testId}
        aria-label={titleOf(node)}
        title={node.kind === 'pinned-tab' ? titleOf(node) : undefined}
        data-firefox-tab={node.id}
        role="tab"
        tabIndex={tabs.selected === node.id ? 0 : -1}
        aria-selected={tabs.selected === node.id}
        onClick={() => tabs.select(node.id)}
        onKeyDown={(event) => tabs.navigate(node.id, event)}
      >
        <span className="xs-pane__title">{titleOf(node)}</span>
      </button>
    );
  }
  return (
    <div className={className} data-testid={testId}>
      <header className="xs-pane__title" data-windease-handle>
        {titleOf(node)}
      </header>
    </div>
  );
}

const chrome: ChromeMap = {
  group: ({ node }) => (
    <Container
      parentId={node.id}
      chrome={chrome}
      affordances
      className={withMetaClass('xs-group', node)}
    />
  ),
  panel: Pane,
  'pinned-tab': Pane,
};

/** Panes a seam hid under `overshoot: 'hide'`. The handle each one leaves in the row shows it again. */
function Hidden({ preset }: { preset: Preset }) {
  const store = useStore();
  const ids = useMemo(() => presetNodes(preset).map(({ node }) => asNodeId(node.id)), [preset]);
  const key = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => ids.filter((id) => store.getNode(id)?.lifecycle.state === 'hidden').join(' '),
  );
  return (
    <p className="xs-hidden">
      Hidden: <output data-testid="xs-hidden">{key || '(nothing)'}</output>
    </p>
  );
}

/** The root strip's `zoom`: the pane that fills it while the rest wait, as tmux's prefix-z does. */
function Zoom({ preset, zoomed }: { preset: Preset; zoomed: string }) {
  const store = useStore();
  const rootId = asNodeId(preset.mechanics.id);
  const panes = useChildren(rootId).filter((node) => node.lifecycle.state === 'visible');
  return (
    <label className="xs-zoom">
      Zoomed:{' '}
      <select
        data-testid="xs-zoom"
        value={panes.some((pane) => pane.id === zoomed) ? zoomed : ''}
        onChange={(e) => store.updateContainerConfig(rootId, { zoom: e.target.value || undefined })}
      >
        <option value="">(none)</option>
        {panes.map((pane) => (
          <option key={pane.id} value={pane.id}>
            {titleOf(pane)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The overlay mounts once the strip has laid out the tab buttons. */
function FirefoxTabReveal({
  frameRef,
  activeTab,
  zoomed,
}: {
  frameRef: RefObject<HTMLDivElement | null>;
  activeTab: string;
  zoomed: string;
}) {
  useRevealSelectedTab(frameRef, activeTab, {
    zoom: zoomed,
    pinned: '[data-node="firefox-pinned"]',
  });
  return null;
}

function PresetView({ preset }: { preset: Preset }) {
  const store = useMemo(() => presetToStore(preset), [preset]);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const rootId = asNodeId(preset.mechanics.id);
  useEffect(
    () =>
      BLENDER_PRESETS.includes(preset)
        ? followBlenderMerges(store, rootId, () => preset.viewport)
        : undefined,
    [store, preset, rootId],
  );
  const zoomed = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => (store.getNode(rootId)?.container?.config as { zoom?: string } | undefined)?.zoom ?? '',
  );
  const [selected, select] = useState(
    () =>
      Object.entries(preset.data?.nodes ?? {}).find(
        ([, node]) => node.className === 'ff-initial',
      )?.[0],
  );
  const activeTab = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => {
      if (selected === undefined || !zoomed) return selected;
      const target = store.getNode(asNodeId(zoomed));
      if (!target?.container) return zoomed;
      const tabs = store.getChildren(target.id).filter((tab) => tab.lifecycle.state === 'visible');
      return tabs.find(({ id }) => id === selected)?.id ?? tabs[0]?.id;
    },
  );
  const navigate = (id: string, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs = [
      ...(frameRef.current?.querySelectorAll<HTMLButtonElement>('[data-firefox-tab]') ?? []),
    ];
    const index = tabs.findIndex((tab) => tab.dataset.firefoxTab === id);
    const count = tabs.length;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % count
        : event.key === 'ArrowLeft'
          ? (index + count - 1) % count
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? count - 1
              : -1;
    const button = tabs[next];
    const nextId = button?.dataset.firefoxTab;
    if (!button || !nextId) return;
    event.preventDefault();
    select(nextId);
    button.focus({ preventScroll: true });
  };
  const tabs = selected === undefined ? null : { selected: activeTab, select, navigate };
  return (
    <Provider store={store}>
      <PresetStyle preset={preset} />
      {/* Inert unless the preset's config declares `reorder`. */}
      <DragProvider>
        <FirefoxTabSelection.Provider value={tabs}>
          <div
            ref={frameRef}
            className={`xs-frame ${presetClass(preset)}`}
            data-testid="xs-frame"
            data-xs-zoomed={zoomed ? '' : undefined}
            {...(tabs ? { role: 'tablist', 'aria-label': 'Firefox tabs' } : {})}
          >
            <Container
              parentId={rootId}
              chrome={chrome}
              viewport={preset.viewport}
              scrollRef={frameRef}
              affordances
              className="windease-zone xs-zone"
              overlay={
                activeTab === undefined
                  ? undefined
                  : ({ placements }) =>
                      placements.size > 0 ? (
                        <FirefoxTabReveal
                          frameRef={frameRef}
                          activeTab={activeTab}
                          zoomed={zoomed}
                        />
                      ) : null
              }
            />
          </div>
        </FirefoxTabSelection.Provider>
      </DragProvider>
      <Hidden preset={preset} />
      <Zoom preset={preset} zoomed={zoomed} />
      <PresetCode preset={preset} />
    </Provider>
  );
}

interface Args {
  preset: string;
}

/** Each pick is one real-software layout from `strip-scenarios/`, built into
 *  a store and rendered with draggable seams. */
export const Presets: Story<Args> = ({ preset: presetId }) => {
  const [preset, pick, run] = usePresetPick(PRESETS, presetId, 'preset');
  return (
    <StrategyRegistryProvider strategies={STRATEGIES}>
      <PresetPicker presets={PRESETS} value={preset} onChange={pick} onReset={run.reset} />
      <PresetInfo preset={preset} />
      <PresetView key={run.key} preset={preset} />
    </StrategyRegistryProvider>
  );
};

Presets.args = { preset: PRESETS[0]!.id };

Presets.argTypes = {
  preset: { options: PRESETS.map((p) => p.id), control: { type: 'select' } },
};
