## A float fills the pane behind the one the pointer is over
- where: src/layout/floating.ts:279 (paneAt)
- scenario: Wrap a strategy that returns two overlapping panes with depths 1.1 and 1.4, with the 1.1 pane later in child order. Drag a float across the overlap in fill mode. Both depths round to 1 and the later pane wins, even though the React host gives the 1.4 pane a higher CSS layer through `placedPaint`. The float should fill the pane painted on top.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: hit testing rounds depths that the renderer preserves
- confidence: sure

## A float jumps back to its old snap position when a reflowed target leaves
- where: src/layout/floating.ts:692 (depart)
- scenario: Snap a small float to the top-left of a tiled pane at x=200, then widen a preceding strip pane so the target moves to x=350. The float follows the target on screen. Move the target to another container without dragging the float again. Departure restores the cached x=212 from the original drag, so the float jumps 150 px instead of staying where it last rested as documented.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: departure only has the drag-time anchor coordinates
- confidence: sure

## Dragging a tall float down from a sticky header can move it up
- where: src/layout/floating.ts:790 (reduce)
- scenario: Snap a 100 px tall float to the bottom-left of a 40 px tall sticky grid header at y=0 with a 12 px inset. Scroll to y=200 and drag the float 20 px down, with that corner as its only eligible one and room below to move. Layout clamps the original corner to y=0 and then sticks the float at y=200. The reducer sticks the header first and computes the unclipped corner at y=128. The drag breaks the snap and puts the float at y=148 instead of y=220.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: layout and drag apply sticky translation and clamping in opposite orders
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 3 findings, files read: 5 -->
