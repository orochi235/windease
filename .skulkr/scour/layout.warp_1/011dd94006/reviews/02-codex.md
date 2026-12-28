## Bow's curve description promises movement its angle channel cannot produce
- where: src/layout/warp/bow.ts:50 (bow)
- scenario: Apply the README's bow(0.4) to a horizontal strip of three equal cards. The angles fan through 36 degrees, but all three card centers retain the same y coordinate. The documented curved run would put the middle card at a different y coordinate from the two end cards. The README also explicitly promises orientation-only behavior, so the same example currently promises incompatible geometry.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: curved placement described for an angle-only pass
- confidence: sure

## A pass can explicitly clear overflow and have warp restore it
- where: src/layout/warp/compose.ts:107 (reportsOverflow)
- scenario: Wrap a scrolling strip with a custom moving pass that compresses a 600px row into a 400px viewport and returns the fitted rectangles with overflow omitted. Warp keeps the base strip's 200px overflow because the omission is treated as no statement and the final calculation only adds positive growth. The result still exposes scroll travel past content that now fits.
- evidence: read
- severity: medium
- fix: src/layout/warp/pass.ts
- size: function
- cause: overflow removal treated as inheritance
- confidence: sure

## A lifted empty grid cell can reject a drop inside its projected area
- where: src/layout/warp/compose.ts:517 (gridRowPoint)
- scenario: Use a 400×400 four-column grid with 100px cells, one occupied cell in the upper-left corner, and passes swell({ reach: 200, lift: 100 }) followed by tilt({ tilt: 1 }). With the layout pointer at x=50, the empty second cell would lift 50px and its projected top is y=20. A drop at about (173,24) is inside that cell, but the fallback projects the whole row with only 25px of lift and misses it. The global inverse maps the drop to a negative grid y and refuses it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic row uses one lift for all columns
- confidence: sure

## A paged floating pane loses its grab position when dragged out of a tilted fill
- where: src/layout/warp/compose.ts:634 (warp)
- scenario: Put floatingStrategy(gridStrategy) inside pageStrategy, set the floating strategy's snap: 'fill' in page config.inner, then warp the page with tilt. Grab the middle of a filled floating pane and drag it into clear space. The target lookup clears the fill, but warp checks top-level options.snap and skips the pane-sized inverse. The float reducer positions the free pane from a globally inverted point, which misses the pointer when the free pane is redrawn at its own depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: floating gesture reads the outer wrapper's options
- confidence: sure

## Moving a shaded desktop window through floatNode uses its expanded height
- where: src/layout/warp/compose.ts:494 (warp)
- scenario: In a tilted desktop with minimize: 'shade', move an existing minimized window within its own desktop using floatNode and an explicit destination point. Its preferred height might be 200px with a 24px shade height. The inverse places the corner for a 200px-tall pane. Desktop keeps the window shaded, so layout projects it using 24px and draws its corner away from the requested point.
- evidence: read
- severity: low
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/place.ts
- size: function
- cause: inverse uses item height instead of drawn height
- confidence: sure

## Floating placement ignores the pointer driving swell
- where: src/layout/warp/compose.ts:487 (warp)
- scenario: Enable pointer tracking on a desktop warped with swell, and drop a tab with tear: 'float' onto it while the pointer is over the destination. The destination layout swells the new floating pane around the pointer, but the float hook inverts the destination with no pointer, so swell acts as identity during placement. With gain above 1 or lift enabled, the window corner shifts away from the drop point as soon as it is drawn.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts, src/layout/page/strategy.ts
- size: design
- cause: float hook drops the destination layout pointer
- confidence: sure

## A grid span drag can reach the next swelled row edge without growing
- where: src/layout/warp/invert.ts:212 (invertEvent)
- scenario: In a resizable grid with fixed 100px row heights, wrap the grid with swell({ axis: 'y', gain: 3, reach: 100 }) and enable pointer tracking. Press the bottom seam of a one-row pane at y=100, then drag to y=200. The moving swell field fixes the current pointer at y=200, so that is exactly where the two-row pane's edge would draw. However, the saved press at y=100 is inverted using the new field centered at y=200. That reduces the displacement from 100px to about 38px, below the grid's 50px threshold, and the pane stays at one row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: saved press inverted through the live hover field
- confidence: sure

## A page bar hides the flat size needed to hold a locked strip pane
- where: src/layout/warp/compose.ts:89 (unwarpedPlacement)
- scenario: Put warp(stripStrategy, [tilt({ tilt: 1 })]) inside a pageStrategy with a top bar. In a centered 200px row, start with two 100px preferred-width siblings and lock the second one's resize axis. Shrink the first pane by dragging its seam left. Strip proposes keeping the locked sibling at 100px by storing its existing flat width. The page offset copies the projected rect, so unwarpedPlacement's identity check falls back to the narrower drawn width. The host rejects the hold as a resize of a locked pane and the seam does not move.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/page/strategy.ts
- size: design
- cause: wrapper frame copy loses unwarped identity
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 8 findings, files read: 3 -->
