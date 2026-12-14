import type { PresetNode } from '../preset.js';

/** A window as content: its title, size and where the user left it. The desktop's `item` makes it a window. */
export const win = (
  id: string,
  title: string,
  w: number,
  h: number,
  placement: Record<string, unknown> = {},
): PresetNode => ({
  id,
  hints: { preferredSize: { w, h } },
  placement,
  meta: { title },
});

/** What every window on a desktop gets: the chrome that draws a title bar. */
export const WINDOW_ITEM: NonNullable<PresetNode['item']> = { kind: 'window' };

/** Title-bar height, matching the bar the stories draw. */
export const BAR = 20;

export const icon = (id: string, title: string, w = 64, h = 64): PresetNode => ({
  id,
  kind: 'icon',
  hints: { preferredSize: { w, h } },
  placement: { icon: true },
  meta: { title },
});

export const palette = (
  id: string,
  title: string,
  w: number,
  h: number,
  placement: Record<string, unknown> = {},
): PresetNode => ({
  id,
  kind: 'palette',
  hints: { preferredSize: { w, h } },
  placement: { floating: true, ...placement },
  meta: { title },
});

/** A window the product itself opens, above every content window; its title is data. */
export const utility = (
  id: string,
  w: number,
  h: number,
  at: { x: number; y: number },
): PresetNode => ({
  id,
  kind: 'window',
  hints: { preferredSize: { w, h } },
  placement: { ...at, layer: 'top' },
});

export const tab = (id: string, title: string): PresetNode => ({
  id,
  kind: 'tab',
  meta: { title },
});

/** A tab of the product's own panels, whose title is data. */
export const panelTab = (id: string): PresetNode => ({ id, kind: 'tab' });
