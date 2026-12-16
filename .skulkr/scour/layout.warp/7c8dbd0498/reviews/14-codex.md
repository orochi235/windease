## A tab torn into a tilted desktop lands away from the cursor
- where: src/layout/warp.ts:941 (warp, composed.float.place)
- scenario: Tear a tab with a 100×100 tearSize into a 400×400 desktop wrapped in tilt({ tilt: 1 }) at local cursor (100, 150). With default horizon and vanishing X, the float hook unprojects that point to about (44.4, 177.8). Tilt draws the new pane's top-left at about (80.9, 159.6), because it projects the bottom edge and uses that edge's scale for the whole pane. The drawn top-left should land at (100, 150).
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse used for a rectangle anchored by its bottom edge
- confidence: sure

## Swell restores scrolling on a desktop configured to clip
- where: src/layout/warp.ts:790 (deformedOverflow)
- scenario: Wrap desktopStrategy() in swell({ gain: 2, reach: 100 }) and set overflowMode to 'clip'. In a 400px-wide viewport, a 100px-wide window starting at x=300 with the pointer at x=350 grows to a right edge of 437.5. The wrapper reports overflow.w of 37.5, which scrollExtentStyle uses to grow the content box. The desktop's documented clip mode should suppress overflow reporting.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/desktop/layout.ts
- size: design
- cause: overflow omitted by policy treated as permission to add overflow
- confidence: sure

## Nesting a swell inside a tilt changes the scroll extent
- where: src/layout/warp.ts:901 (warp, compose)
- scenario: In a 400×400 scrolling desktop, put a 100×100 window at (300, 0) and set the pointer to (350, 100). With swell({ gain: 2, reach: 100 }) followed by tilt({ tilt: 1 }), a single warp reports 37.5px of right overflow. Composing the same passes as warp(warp(desktop, [swellPass]), [tiltPass]) draws the same window but reports no right overflow. The inner wrapper has already centered its overflow calculation around the unprojected x of 462.5, and the outer wrapper reuses it. The same pass sequence should produce the same scroll extent.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: nested content geometry reused after a viewport-only inverse changed its pointer
- confidence: sure

## A tilted grid divider cuts through a pane spanning two rows
- where: src/layout/warp.ts:304 (splitGridSeams)
- scenario: In a gapless 400×400 grid with 100px tracks, place a two-row pane in column 1 next to two single-row panes in column 0, and apply tilt({ tilt: 1 }). The first segment of the column divider at flat x=100 projects to x≈142.9 using the first row's bottom at y=100. The spanning pane's left edge projects to x≈133.3 using its bottom at y=200. The first divider segment overlaps the spanning pane by about 9.5px instead of staying on the boundary. The discrepancy grows away from the vanishing X.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: seam bands use track depth while spanning panes use their own bottom edge
- confidence: sure

## A swelled column divider overshoots the pointer on resize
- where: src/layout/warp.ts:606 (swell, invertAffordance)
- scenario: Wrap a resizable, gapless grid with two 100px pixel columns and spare horizontal room in swell({ gain: 2, reach: 100 }). Start at the center of the first divider at x=100, then drag to x=150 with layoutPointer also at x=150 and a zero grab offset. The current divider is drawn at x=62.5 with local scale 1.5, so the affine inverse reports flat x≈158.3. The grid writes 158px and the next layout draws the divider near x=165.7. The main-axis swell fixes the cursor coordinate, so the resize should write 150px and keep the divider under the pointer.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a local affine approximation used to invert nonlinear divider travel
- confidence: sure

## An outer tilt reads stale divider bands after an inner vertical swell
- where: src/layout/warp.ts:152 (mapResult)
- scenario: In a 400×400 grid with two 100px rows and a tracked column divider, compose warp(warp(gridStrategy, [swell({ axis: 'y', gain: 2, reach: 100 })]), [tilt({ tilt: 1 })]) with pointer y=100. The inner swell moves the first row's top to y=-50 and keeps its bottom at y=100, but copies the divider's original band metadata y=0, h=100. The outer tilt splits the divider from that stale metadata, so the first segment starts at screen y≈42.9 while the row starts at y≈14.3. The divider should follow the row through both passes.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: row band metadata copied without mapping its coordinates
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
