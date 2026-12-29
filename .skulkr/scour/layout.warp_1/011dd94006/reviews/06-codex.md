## Outer Warp drops an inner page's swell overflow when replaying its passes
- where: src/layout/warp/compose.ts:295 (compose)
- scenario: Wrap a zero-bar page containing a warped 200px-wide two-column grid in an outer Warp with bow. Configure the inner swell with a default constructor and the page's inner config with gain 2 and reach 100. With the pointer at x=100, the grid draws 50px past each horizontal edge. The outer Warp replays the inner swell with the page's outer options, where gain defaults to 1, and reports no overflow.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inherited passes retain their pointer but lose their layout arguments
- confidence: sure

## Warp's visibility query sends the base strategy a different pointer from layout
- where: src/layout/warp/compose.ts:473 (warp)
- scenario: Wrap a strategy whose layout and shownChildren both select a child by pointer side, like the half strategy in src/layout/floating.test.ts, with tilt 1 and vanishX 0. In a 100px square, the pointer at (40, 12.5) is left of center in the drawn frame and right of center after inversion. Layout selects the right child while shownChildren selects the left child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility hook forwards the outer pointer unchanged
- confidence: sure

## A tab floated into an active swell misses the drop point
- where: src/layout/warp/compose.ts:487 (warp float.place)
- scenario: Tear a 100px-wide tab into a floating container that feeds its hover pointer to swell with reach 100 and lift 20. Drop well inside the container at (150, 150). The float hook saves (150, 150) directly because it supplies no pointer to the inverse. At that same hover position, layout lifts the new pane by 10px, drawing its top at y=140 instead of y=150.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts, src/layout/page/strategy.ts
- size: design
- cause: placement hook drops the destination hover field
- confidence: sure

## Adding a zero-bar page changes the drop row in a tilted grid gap
- where: src/layout/warp/compose.ts:509 (gridRowPoint)
- scenario: Use a 200px square two-by-two grid with only its top-left cell occupied, tilt 1, and drop at (130, 90). The first drawn row ends near y=83 and the second starts at y=100, so the gap belongs to row 0. Wrapping the same grid in an assigned page with no bar disables the drawn-row lookup. The global inverse yields y above 100 in table coordinates and sends the drop to row 1.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: grid row inversion depends on the outermost cellAt function's identity
- confidence: sure

## Pointer-driven swell reinterprets a grid span's fixed press origin on every move
- where: src/layout/warp/invert.ts:212 (invertEvent)
- scenario: In a uniform grid with 100px rows and room to grow, start a one-row span drag at y=100 with vertical swell enabled, gain 2 and reach 100. Move the pointer to y=160 while layout follows it. The current pointer inverts to y=160 and the original press should stay at flat y=100, which puts the target past the midpoint to span 2. Instead the press is inverted through the field now centered at y=160. It becomes about y=127, leaving the span at 1.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout-types.ts
- size: design
- cause: press-time point uses move-time deformation
- confidence: sure

## A tilted filled float detaches at the wrong depth when its fill config is inside a page
- where: src/layout/warp/compose.ts:634 (warp event forwarder)
- scenario: Put floatingStrategy inside a zero-bar page, set snap to fill in the page's inner config, and tilt the page. Fill a 200px-high tile with a float whose free height is 100px, then drag it by its midpoint into empty space. Warp skips the inverse for the detached size because it checks the page's top-level snap option. The fallback projects the grab using the old filled pane's 100px distance to the near edge, while the detached float's midpoint is only 50px from that edge. The pane jumps away from the grab when it shrinks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fill-specific inversion reads the wrapper's config instead of the floating strategy's config
- confidence: sure

## Files read
src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 6 findings, files read: 3 -->
