import type { PlacedRect } from '../layout-types.js';
import type { LayoutInput } from './forward.js';
import type { DispatchContext, DispatchResult } from './strip/drag/dispatch.js';

export const GRID_CELLS = Symbol('gridCells');
/** Store-free placement proposals that wrappers can replay against trial geometry. */
export const STRIP_PROPOSALS = Symbol('stripProposals');

type GeometryInput<TState> = Pick<LayoutInput<TState>, 'items' | 'container' | 'options'> & {
  state?: TState | undefined;
};

interface GridCells {
  cols: number;
  rows: number;
  at(col: number, row: number): PlacedRect;
}

export interface GeometryHooks<TState> {
  [GRID_CELLS]?(input: GeometryInput<TState>): GridCells | undefined;
  [STRIP_PROPOSALS]?(input: DispatchContext & { state?: TState | undefined }): DispatchResult;
}
