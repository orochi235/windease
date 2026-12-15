## Warp drops the strategy's shown-children hook
- where: src/layout/warp.ts:1078 (warp)
- scenario: In a parent with a focused leaf followed by a non-focusable warped strip, hide the focused leaf. The strip has lifecycle-visible children in order B, A and `zoom: A`. The successor search enters the strip and picks B even though layout only shows A. The wrapper drops strip's `shownChildren` hook, so the search falls back to lifecycle visibility. The same loss affects stack tabs and strip capacity.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: shownChildren omitted from wrapper forwarding
- confidence: sure

## A magnified strip seam falls behind a pointer that moves the magnification field
- where: src/layout/warp.ts:899 (invertEvent)
- scenario: Use a pointer-enabled horizontal strip with an unstepped seam at x=100 and `swell({ gain: 2, reach: 100 })`. Grab the centered seam at x=100 and move to x=150. With the pointer field updated to x=150, x=100 inverts to about 123.21 and x=150 inverts to 150. Strip dispatch consumes the resulting 26.79px delta and puts the flat seam at x≈126.79, which draws at x≈106.28. The seam should land under the pointer when the row has the travel available.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: previous pointer inverted in the current field and used as the baseline for a relative resize
- confidence: sure

## A tilted desktop's top resize edge moves at the wrong rate
- where: src/layout/warp.ts:513 (tilt.invertAffordance)
- scenario: In a 400px-high desktop with `tilt: 1` and default horizon, resize the north edge of a window spanning y=100–200. Drag its north handle center down 20px. The rendered window scales about its unchanged bottom edge at 2/3, so this requires 30 layout pixels. The inverse treats the handle as a projected point and yields about 33 layout pixels, moving the drawn edge about 22px. Continuing the drag accumulates the error.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: projected point inverse used for an edge whose projection scale is fixed by the opposite edge
- confidence: sure

## Nesting tilt outside swell changes scroll extent for the same drawn layout
- where: src/layout/warp.ts:1061 (warp.compose)
- scenario: In a 400px-high container, place a pane from y=300 to y=400. Use a vertical swell with gain 2 and reach 100, followed by tilt 1. At pointer y=350, `warp(base, [swellPass, tiltPass])` computes the swell-only overflow at y=350 and reports 37.5px. `warp(warp(base, [swellPass]), [tiltPass])` draws the same pane but reports about 26.04px, because it reuses internal overflow geometry computed at y≈369.23, the tilt-inverted pointer. The viewport-only tilt should leave the swell-only content extent alone in either composition.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inherited overflow geometry was evaluated with the viewport-transformed pointer
- confidence: sure

## Tearing a tab into a tilted desktop misses the drop point
- where: src/layout/warp.ts:1109 (warp.float.place)
- scenario: Tear a 100×100 tab into a 400×400 desktop wrapped in tilt 1, with the cursor at (100, 200) and room to place the window. Warp inverts the cursor as a single point to (65, 260). Tilt then draws the window using the scale at its bottom edge y=360, so the new window's top-left appears around (77, 245). The tear path promises to place that corner at the cursor.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts
- size: design
- cause: point inverse ignores the incoming rectangle's height and projection anchor
- confidence: sure

## Warping an unchecked custom strategy reports its valid options as unknown
- where: src/layout/warp.ts:983 (warp)
- scenario: Register a custom strategy which reads `columns` from its options and omits the optional `configSpec`. Its config is valid without diagnostics. Wrap it in `warp(custom, [bow(0.4)])` and the host warns that `columns` is unknown whenever it checks the same configured container, even though the wrapped layout still uses it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: missing base spec treated as an exhaustive empty spec
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

The listed `src/layout/strip.ts` is absent at the frozen commit. The split strip implementation was consulted for call context.

<!-- done: 6 findings, files read: 3 -->
