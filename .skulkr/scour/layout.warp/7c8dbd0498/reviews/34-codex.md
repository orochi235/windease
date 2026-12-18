## A free floating pane in fill mode jumps away from the pointer under tilt
- where: src/layout/warp.ts:1852 (warp)
- scenario: Wrap floatingStrategy in tilt({ tilt: 1 }), enable snap: 'fill', and drag an already free 100px-tall pane by its center over empty space in a 600px-tall container. The fallback inverse uses the cursor's own depth, while the pane is drawn using the depth of its bottom edge. For a free pane at flat y=200, its drawn center is y≈216.7. Inverting that center as a bare point yields flat y=255, so even an arbitrarily small drag can move the stored top from 200 to about 205. The grabbed point should stay under the cursor.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: size-aware inverse restricted to panes leaving a fill
- confidence: sure

## Tilt uses the wrong height to place a floating child with a retained fixed size
- where: src/layout/warp.ts:1722 (warp)
- scenario: Float a child with a 100px preferred height and a retained 200px placement height into warp(floatingStrategy(), [tilt({ tilt: 1 })]) without an explicit tear size. The inverse calculates the new top-left using the 200px height from itemSize, but floating layout draws the 100px height from its own sizeOf. The resulting projected corner misses the supplied drop point. Such a child can carry its placement size from a strip, since placement survives a move.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: inverse and floating layout use different sizing rules
- confidence: sure

## An outer tilt changes the swell pointer used to measure overflow
- where: src/layout/warp.ts:1525 (compose)
- scenario: Lay out a full-width 600px strip in a 600px-tall container with swell({ gain: 2, reach: 100 }) followed by tilt({ tilt: 1 }). Put the pointer at (590, 150). The swell that actually runs sees x=807.5 after inverse perspective and shifts the right edge 50px left, adding no right overflow. The overflow replay omits tilt's inverse and feeds swell x=590, shifting the right edge 9.5px right and reporting 9.5px of right overflow. The measurement should exclude tilt's geometry while retaining the pointer that drove the content deformation.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: overflow replay recomputes pointer frames from a filtered pass chain
- confidence: sure

## A lifted floating pane misses its grab point when it leaves a fill
- where: src/layout/warp.ts:1853 (warp)
- scenario: Wrap a floating grid in swell({ reach: 100, lift: 40 }) with snap: 'fill'. Grab a filled pane one-quarter of the way across and drag it into empty space, with the swell pointer following the drag. For a free pane 100px wide, its center is 25px beyond the grab, so the entire drawn pane lifts 30px. The generic inverse at the cursor adds 40px instead. The pane draws 10px below the intended grab position as it leaves the fill.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: fill release inverts lift at the cursor instead of at the resized pane's center
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 4 findings, files read: 3 -->
