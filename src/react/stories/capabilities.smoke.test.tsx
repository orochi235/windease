import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FlowVersusPlaced } from './FlowMode.stories.js';
import { MoveWithShiftArrow } from './KeyboardMove.stories.js';
import { Trays } from './RecursiveZones.stories.js';
import { Repel } from './Repel.stories.js';
import {
  DragToTheEdgeToScroll,
  GridOverflowModes,
  ScrollAwareNavigation,
} from './Scrolling.stories.js';
import { Stack } from './Stack.stories.js';

/** A story that throws on mount is a broken demo nobody notices until they
 *  open Ladle. These assert only that each one mounts and puts its boxes on
 *  screen — the gestures themselves belong to the Playwright suite.
 *
 *  The keyboard story is checked at its groups rather than its panes: its
 *  nested containers take no explicit viewport, so they measure through a
 *  ResizeObserver that jsdom does not have and stay empty here. */
const STORIES = [
  ['keyboard move', MoveWithShiftArrow, '.cap-group', 2],
  ['flow mode', FlowVersusPlaced, '.cap-pane', 5],
  ['scroll-aware navigation', ScrollAwareNavigation, '.cap-pane', 8],
  ['drag to the edge', DragToTheEdgeToScroll, '.cap-pane', 8],
  ['grid overflow modes', GridOverflowModes, '.cap-pane', 8],
] as const;

describe('capability stories', () => {
  for (const [name, Story, selector, count] of STORIES) {
    it(`${name} mounts and renders ${count} ${selector}`, async () => {
      const { container } = render(<Story />);
      await waitFor(() =>
        expect(container.querySelectorAll(selector).length).toBeGreaterThanOrEqual(count),
      );
    });
  }
});

it('rebuilds embedded trays when their controls change', async () => {
  const { container, rerender } = render(<Trays />);
  expect(await screen.findByText('Tray 2')).toBeDefined();
  const zone = container.querySelector('[data-node-container="z"]')!;
  const height = Number.parseFloat((zone as HTMLElement).style.height);
  rerender(<Trays cols={1} trayChildren={6} showSecondTray={false} />);
  expect(await screen.findByText('Solo')).toBeDefined();
  expect(screen.queryByText('Tray 2')).toBeNull();
  const resized = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
  expect(Number.parseFloat(resized.style.height)).toBeGreaterThan(height);
});

it('shows one stack body and keeps the selected tab while updating spacing', async () => {
  const { container, rerender } = render(<Stack />);
  const second = await screen.findByRole('button', { name: 'Item 2' });
  expect(container.querySelector('[data-node="stack-1"]')).not.toBeNull();
  expect(container.querySelector('[data-node="stack-2"]')).toBeNull();
  fireEvent.click(second);
  await waitFor(() => expect(container.querySelector('[data-node="stack-2"]')).not.toBeNull());
  expect(container.querySelector('[data-node="stack-1"]')).toBeNull();
  rerender(<Stack gap={24} padding={24} />);
  const tabs = screen.getByRole('navigation', { name: 'Stack panes' });
  expect(tabs.style.gap).toBe('24px');
  expect(screen.getByRole('button', { name: 'Item 2' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Item 1' }).getAttribute('aria-pressed')).toBe('false');
});

it('describes the default repel gap for an invalid control value', () => {
  const { container } = render(<Repel gap={-1} drift="100" />);
  expect(container.querySelector('.repel-hint')?.textContent).toContain('keeps 8px from the rest');
});
