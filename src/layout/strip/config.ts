export interface StripConfig {
  axis?: 'x' | 'y';
  gap?: number;
  padding?: number;
  /**
   * When true, items without a preferredSize along the main axis share any
   * leftover space. When false (default), defaultItemSize can give hintless
   * panes a fixed extent. A stored size, measurement, or share switches the
   * entire row away from ordinary preferred sizes, except in unplaced mode.
   */
  fill?: boolean;
  /**
   * Main-axis size assigned to panes without a preferred size, measured
   * extent, placement size, or share when fill=false. Setting 0 gives these
   * panes no extent beyond their minimum. When unset, the fallback is 0 in
   * a row sized by preferred hints or using `overflowMode: 'unplaced'`. In
   * other rows with stored sizes, measurements, or shares, hintless panes
   * divide what remains. Ignored when fill=true.
   */
  defaultItemSize?: number;
  /**
   * When true (default), trailing-edge resize affordances are emitted on
   * every non-last child. Consumers can set false to disable.
   */
  resizable?: boolean;
  /**
   * How a resize affordance distributes its delta.
   *
   * `'redistribute'` (default) resizes the dragged child and may propose
   * placement updates for siblings to keep the seam on track. A controlled
   * placement handler should accept those sibling proposals as well.
   *
   * `'neighbor'` trades extent between the dragged child and the one after
   * it, conserving total extent. It may also propose placement updates to hold
   * the rendered sizes of other panes. Accept those proposals to preserve the
   * sizes outside the resized pair.
   */
  resizeMode?: 'redistribute' | 'neighbor';
  /**
   * What pushing a seam past a pane's floor does: it arms a bury, and releasing
   * there buries the pane. `'destroy'` unregisters it, with no confirmation
   * step. `'hide'` hides it instead, as VS Code does with a sidebar dragged
   * shut, and the pane's size is kept for `showNode`; a pane with `lock.hide`
   * never arms, and its seam clamps. Unset, seams only resize.
   *
   * What becomes of a destroyed pane's extent is ordinary re-layout, so panes
   * carrying an explicit `placement.size` under `fill: false` leave it empty
   * rather than absorbing it. Ignored unless `resizeMode: 'neighbor'`; a
   * redistribute seam spreads its delta across every sibling and so has no
   * single pane to name.
   *
   * `'join'` is the deprecated name for `'destroy'`, removed in 3.0.
   */
  overshoot?: 'destroy' | 'hide' | 'join';
  /** @deprecated `overshoot: 'destroy'`; removed in 3.0. `overshoot` outranks it. */
  joinOnOvershoot?: boolean;
  /** Main-axis pixels past the floor before a bury arms, and of travel before
   *  a hidden pane's handle shows it. Defaults to 24. */
  buryThreshold?: number;
  /** @deprecated Renamed `buryThreshold`; removed in 3.0. */
  joinThreshold?: number;
  /**
   * Absolute cap on the number of items the zone accepts. Items beyond this
   * count go to `unplaced` and the default `canAccept` rejects drops that
   * would overflow it.
   */
  maxItems?: number;
  /**
   * What to do when the panes ask for more main-axis extent than the container
   * has.
   *
   * `'squeeze'` (default) scales them down until floors bind, then reports the
   * remainder as `overflow`.
   *
   * `'scroll'` lays out at the extent the panes asked for and reports the
   * whole excess as `overflow`, for a host that sizes a scrolling box to it.
   * A measured pane holds at its measurement rather than shrinking below it.
   * A pane whose placement sets `sticky: true` is reported in
   * `LayoutResult.sticky`, so a host holds it at the leading edge while the
   * rest scroll (Firefox's pinned tabs).
   *
   * `'unplaced'` places what fits at full extent and sends the rest to
   * `unplaced`. A pane without a stored or measured size or a share is
   * admitted using its preferred size when present. Shares divide the remaining space
   * among the admitted panes. Composes with `maxItems`, which caps by count.
   *
   * `'overlap'` keeps every pane at full extent and shortens the step between
   * them until the row fits, so panes slide over each other — a hand of cards,
   * a dock that has run out of dock. `peek` floors the step; what the floor
   * will not absorb is reported as `overflow`, as under `'squeeze'`. Panes
   * overlap in child order, so a host paints in that order and the
   * last-painted takes the pointer.
   */
  overflowMode?: 'squeeze' | 'scroll' | 'unplaced' | 'overlap';
  /**
   * Under `overflowMode: 'unplaced'`, what the first pane does when it alone
   * is longer than the container. It is placed either way, so the container
   * never renders empty. `'clamp'` (default) holds it to the container;
   * `'overflow'` lays it out at the extent it asked for and reports the excess
   * as `overflow`, for a host that would sooner scroll to it than crop it.
   */
  oversize?: 'clamp' | 'overflow';
  /**
   * Under `overflowMode: 'overlap'`, how much of each covered pane stays
   * visible, in px. Defaults to 24. The analogue of `squeeze`'s `minSize`
   * floor and for the same reason: below it a pane stops being separately
   * clickable. A pane narrower than `peek` stays fully visible. Nonpositive
   * and nonfinite values use the default.
   */
  peek?: number;
  /**
   * Where main-axis space the panes leave goes: `'start'` (default) packs them
   * at the leading edge, `'center'` and `'end'` shift the row, and `'between'`
   * spreads the space into the gaps, leaving a lone pane at the start. Nothing
   * moves when the panes fill or overflow the row.
   */
  justify?: 'start' | 'center' | 'end' | 'between';
  /**
   * Main-axis quantum, the way tmux and Emacs size panes in character cells.
   * Flexible panes first round down within their size limits. Spare whole steps
   * go one apiece to eligible panes from the start of the row. The last
   * eligible pane carries the remaining fraction where its limits allow.
   * Pixel requests and seam drags still snap to the nearest step. Seam bounds
   * narrow to whole steps. `gap` and `padding` are not stepped.
   */
  step?: number;
  /**
   * The child that fills the container, inside `padding`, while the rest are
   * withheld as `unplaced` and keep their placement to return to (tmux's
   * prefix-z). No seams are emitted while zoomed. An id naming no visible
   * child is ignored.
   */
  zoom?: string;
  /**
   * What a child that declares a shape does with the cross axis. A child
   * declares one with `hints.aspect` or `hints.turn`; every other child fills
   * the cross axis whatever this says.
   *
   * `'stretch'` (default) ignores the shape and fills, which is what the row
   * has always done. The other three derive the child's cross extent from its
   * shape and put the slack at the far edge (`'start'`), the near edge
   * (`'end'`), or split it (`'center'`).
   */
  crossAlign?: 'stretch' | 'center' | 'start' | 'end';
}
