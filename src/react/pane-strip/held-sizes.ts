/**
 * The sizes a seam gives a strip's panes, beside the sizes that were chosen for them. A drag moves the two panes at
 * its seam, whose new sizes are chosen. In a strip too short for every chosen size it also holds the other panes at the
 * squeezed sizes they were drawn at, so that nothing jumps on release; a held pane grows back toward its chosen size by
 * whatever room the strip later gains.
 */

/** A pixel size drawn in place of the chosen one. */
export interface HeldSize {
  size: number | undefined;
  /** The chosen size it stands in for. Another choice for the pane ends it. */
  over: number | undefined;
}

/** One pane as the arithmetic reads it. */
export interface SizedPane {
  id: string;
  /** Takes what the others leave, or is hidden: either way it takes no size of its own from the strip. */
  sizeless: boolean;
  /** A folded pane's own extent, which no size sets. */
  extent?: number;
  chosen: number | undefined;
  /** The chosen size in pixels when the public choice uses another unit. */
  pixels?: number | undefined;
}

export type HeldSizes = ReadonlyMap<string, HeldSize>;

/** The size a pane is drawn at: the held one, unless another has been chosen since. */
export function drawnSize(
  held: HeldSizes,
  id: string,
  chosen: number | undefined,
  pixels = chosen,
): number | undefined {
  const hold = held.get(id);
  return hold && hold.over === chosen ? hold.size : pixels;
}

/** Retire overrides whose pane or choice is no longer present. */
export function reconcileHeld(held: HeldSizes, panes: readonly SizedPane[]): HeldSizes {
  if (held.size === 0) return held;
  const live = new Map<string, HeldSize>();
  for (const { id, chosen } of panes) {
    const override = held.get(id);
    if (override && override.over === chosen) live.set(id, override);
  }
  return live.size === held.size ? held : live;
}

/** What a strip `extent` pixels long leaves its fill pane. */
export function leftToFill(extent: number, panes: readonly SizedPane[], held: HeldSizes): number {
  let left = extent;
  for (const { id, sizeless, extent: own, chosen, pixels } of panes) {
    if (!sizeless) left -= own ?? drawnSize(held, id, chosen, pixels) ?? 0;
  }
  return left;
}

/** `held` with each pane let grow toward its chosen size, in order, by `room` pixels in all. */
export function regrown(held: HeldSizes, panes: readonly SizedPane[], room: number): HeldSizes {
  let free = room;
  const next = new Map(held);
  for (const { id, sizeless, extent, chosen, pixels = chosen } of panes) {
    const size = drawnSize(held, id, chosen, pixels);
    if (free <= 0 || sizeless || extent !== undefined || size === undefined || pixels === undefined)
      continue;
    const grown = Math.min(free, pixels - size);
    if (grown <= 0) continue;
    if (size + grown >= pixels) next.delete(id);
    else next.set(id, { size: size + grown, over: chosen });
    free -= grown;
  }
  return free === room ? held : next;
}
