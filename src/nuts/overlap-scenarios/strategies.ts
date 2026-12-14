import { desktopStrategy } from '../../layout/desktop/index.js';
import { floatingStrategy } from '../../layout/floating.js';
import { gridStrategy } from '../../layout/grid/index.js';
import { shelfStrategy } from '../../layout/shelf.js';
import { stackStrategy } from '../../layout/stack.js';
import { stripStrategy } from '../../layout/strip/index.js';
import type { LayoutStrategy } from '../../layout-types.js';

/** Every `strategy` id the presets below name, for a store host or a test. */
export const OVERLAP_STRATEGIES: Record<string, LayoutStrategy<unknown, string, unknown>> = {
  desktop: desktopStrategy() as never,
  'desktop-shelf': desktopStrategy(shelfStrategy) as never,
  'desktop-grid': desktopStrategy(gridStrategy) as never,
  floating: floatingStrategy() as never,
  'floating-grid': floatingStrategy(gridStrategy) as never,
  'floating-strip': floatingStrategy(stripStrategy) as never,
  stack: stackStrategy as never,
  strip: stripStrategy as never,
};
