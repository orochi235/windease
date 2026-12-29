import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, expect, it } from 'vitest';
import { asNodeId } from '../../node.js';
import { OVERLAP_STRATEGIES, PRESETS } from '../../nuts/overlap-scenarios/index.js';
import { type Preset, presetToStore } from '../../nuts/preset.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { StrategyMap } from './StrategyMap.js';

afterEach(cleanup);

const GIMP = PRESETS.find(({ id }) => id === 'gimp-2.8-multi-window')!;

/** The GIMP desktop without its title-bar clamp, so a window can pass the right edge. */
const UNCLAMPED: Preset = {
  ...GIMP,
  mechanics: { ...GIMP.mechanics, strategy: 'desktop', config: { drag: true } },
};

function setup(clipRoot: boolean) {
  const store = presetToStore(UNCLAMPED);
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={OVERLAP_STRATEGIES}>
        <StrategyMap rootId={GIMP.mechanics.id} viewport={GIMP.viewport} clipRoot={clipRoot} />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const rightOf = (id: string) => {
    const rect = [...container.querySelectorAll('rect')].find((r) => r.textContent === id);
    return Number(rect?.getAttribute('x')) + Number(rect?.getAttribute('width'));
  };
  const extent = () =>
    Number(container.querySelector('svg')?.getAttribute('viewBox')?.split(' ')[2]);
  return { store, container, rightOf, extent };
}

it.each([
  [true, 800],
  [false, 850],
])('with clipRoot %s, draws a window dragged past the edge to x=%i', async (clipRoot, right) => {
  const { store, rightOf, extent } = setup(clipRoot);
  await act(async () => store.patchPlacement(asNodeId('gimp-img-2'), { x: 370 }));
  expect(rightOf('gimp-img-2')).toBe(right);
  // The outlines' own stroke adds a few pixels.
  expect(Math.abs(extent() - right)).toBeLessThan(10);
});

it('draws a change published while it mounts', () => {
  const store = presetToStore(GIMP);
  function HideOnMount() {
    useLayoutEffect(() => {
      store.hideNode(asNodeId('gimp-img-2'));
      store.flushNow();
    }, []);
    return null;
  }
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={OVERLAP_STRATEGIES}>
        <StrategyMap rootId={GIMP.mechanics.id} viewport={GIMP.viewport} />
        <HideOnMount />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const drawn = [...container.querySelectorAll('rect')].map((r) => r.textContent);
  expect(drawn).not.toContain('gimp-img-2');
  expect(drawn.length).toBeGreaterThan(1);
});

it('draws nothing while the root is hidden', async () => {
  const { store, container } = setup(true);
  expect(container.querySelector('.strategy-map__pane')).not.toBeNull();
  await act(async () => store.hideNode(asNodeId(GIMP.mechanics.id)));
  expect(container.querySelector('.strategy-map__svg rect')).toBeNull();
});
