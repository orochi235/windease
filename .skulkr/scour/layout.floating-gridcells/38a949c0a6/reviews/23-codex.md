## Corner-mode floats leave the container edge before the pointer returns
- where: src/layout/floating.ts:796 (floatingStrategy.reduce)
- scenario: In corner mode, grab a 100px-wide float at x=180 halfway down a 300px-wide container and drag it 80px right. Its origin clamps at 200. Reverse the pointer by 1px and the float immediately moves to 199, even though the pointer and original grab imply an origin of 259. The float should hold at 200 until the requested origin comes back within bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer movement is applied to the last clamped origin instead of resolving from the pointer and original grab
- confidence: sure

## A float jumps when dragged away from a clamped sticky corner
- where: src/layout/floating.ts:790 (floatingStrategy.reduce)
- scenario: With bottom-left as the only eligible corner and zero inset, snap a 100px-tall float to a 40px-tall sticky grid header in the second column at x=150, y=0. Layout first clamps the float to y=0 and scrolling to y=200 then draws it at y=200. Drag it down by 20px with a 12px snap threshold. The reducer starts at y=140 by taking the bottom-left corner of the already displaced header, so it detaches at y=160 instead of y=220.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rendering clamps before applying stickiness while the reducer applies stickiness before clamping
- confidence: sure

## Floating around strip drops the tiled children's minimum size
- where: src/layout/floating.ts:652 (floatingStrategy)
- scenario: Put a child container using floatingStrategy(stripStrategy) inside a resizable strip, and give two tiled children in the nested strip a 120px minimum width each. The outer strip can shrink the child container below 240px and the inner strip overflows. With the same tiled children in a plain nested strip, the limits query gives the outer seam the combined floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapper never exposes the inner strategy's limits query for its tiled subset
- confidence: sure

## Removing a reflowed snap pane sends the float back to its old position
- where: src/layout/floating.ts:692 (floatingStrategy.depart)
- scenario: Snap a float to a grid pane at x=300, then resize the grid so the pane and the anchored float move to x=450. Move the pane out of the container without touching the float. The float jumps back to x=300 even if both positions still fit. The README says it stays at its last snapped position when the pane goes away.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: departure uses the anchor position cached during the last drag, which layout reflows never refresh
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 4 findings, files read: 5 -->
