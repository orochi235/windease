## A neighbor drag can evict an untouched pane in unplaced mode
- where: src/layout/strip/drag/dispatch.ts:81 (dispatchStrip)
- scenario: In a 200px unplaced row with neighbor resizing, A stores 20px, B and C each store a half share, and their preferred widths are 150px and 30px respectively. All three are admitted and render at 20/90/90. Drag A's seam right by 20px. The resize resolves to 40/70/90 using the currently admitted panes, but the next layout admits using 40/150/30, drops C, and expands B to take the remaining 160px. A neighbor drag should preserve C and transfer only 20px from B to A.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts, src/layout/strip/drag/stored.ts
- size: design
- cause: resize simulation skips capacity selection
- confidence: sure

## An end-aligned seam becomes locked after it uses the last free pixel
- where: src/layout/strip/layout.ts:97 (layoutStrip)
- scenario: In a 300px end-aligned row with fixed 100px panes A and B, lock A against resizing. The seam can move left by 100px by growing B to 200px. Once the row fills, the same seam lists A in affects, so ContainerHost refuses further input in either direction. Moving right could still shrink B without changing A, so the user should be able to reverse the gesture.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/container-host/strategy-calls.ts
- size: design
- cause: direction-independent lock check on a direction-dependent seam
- confidence: sure

## A neighbor drag in an overlapping row can miss the pointer
- where: src/layout/strip/drag/dispatch.ts:63 (dispatchStrip)
- scenario: Lay out three 100px panes A/B/C in 160px with overlap, default peek, and neighbor resizing. The starts are 0/30/60 and B's seam is at 130. Drag that seam left by 60px. The neighbor branch writes 40px for B and 160px for C. The overlap floors then put B at 24 and C at 48, so the seam lands at 64 instead of 70 and C ends at 208 instead of 160. Resolve the drag against the overlap geometry and clamp unreachable travel so the neighbor seam behaves consistently with its rendered motion.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/layout.ts
- size: design
- cause: neighbor dispatch treats pane extent as seam travel under overlap
- confidence: sure

## Finishing a turn can stretch a card to its entire allocated pane
- where: src/layout/strip/shape.ts:71 (placedRect)
- scenario: Use a card with preferred size 100×80 and a stored main-axis width of 200px in an x strip with crossAlign center. Near the end of a turn to 0°, the drawing metadata renders the card about 100×80 centered in its 200px allocation. At exactly 0°, crossOf still sizes the row around the intrinsic shape, but placedRect drops the drawing metadata and the adapter draws a 200×80 card. The final frame should keep the drawn size and center that the animation approaches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: upright turns lose the drawn box when the footprint and allocation differ
- confidence: sure

## Stepping deliberately narrow panes can overflow a row that fits
- where: src/layout/strip/step.ts:66 (stepped)
- scenario: Give two panes stored widths of 26px, minimum widths of 100px, and a 10px step in a 52px strip. Both deliberately render below their minima. Stepping rounds both to 30px, then excludes both from remainder assignment because they were already below their floors. The row overflows by 8px even though one pane could take the remainder at 22px under the same deliberate below-floor exemption.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remainder pass excludes every explicitly undersized pane
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 5 findings, files read: 14 -->
