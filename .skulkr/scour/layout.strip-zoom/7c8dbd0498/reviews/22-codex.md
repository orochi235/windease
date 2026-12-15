## Top-edge resize drifts off the pointer on a tilted desktop
- where: src/layout/warp.ts:495 (desktopCorner)
- scenario: In a 400×400 desktop with tilt 1 and a 100×100 resizable window at y=100, drag its north edge down 20 screen px. The window's bottom stays fixed, so its 2/3 scale calls for 30 layout px. The north edge is classified as a generic vertical divider and uses the point projection's varying depth instead, giving about 34 layout px and moving the handle past the pointer. The north corners already use the pane frame.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: desktop edge recognition excludes single-axis handles
- confidence: sure

## Nested warp reports different scroll overflow from the same pass sequence
- where: src/layout/warp.ts:1141 (warp compose)
- scenario: Wrap a 400px-wide row reaching its right edge in swell with gain 2 and reach 40, then wrap that strategy in tilt 1. In a 400×400 viewport at pointer (300,100), the inner swell stores overflow computed at the tilt-inverted x=375. Putting the same passes in one warp computes content overflow at x=300 because tilt is viewport-only. Both draw the same layout, but the nested version reports about 17px of right overflow where the single warp reports 20px.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: cached inner content geometry already uses the viewport-transformed pointer
- confidence: sure

## Tilted desktop position holds invert the window's top-left at the wrong depth
- where: src/layout/warp.ts:1193 (warp float.place)
- scenario: In a 400×400 desktop with tilt 1 and cascade 100, take a 100×100 move-locked window in the second cascade slot at (100,100). Its displayed top-left is about (133.3,100), because tilt scales the whole box at its bottom edge. When a child reorder would displace this window, the host passes that displayed origin and the incumbent to float.place to hold its position. The point inverse returns about (83.3,100), so the next rendered window moves left.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: point inverse used for a window-frame origin
- confidence: sure

## A tall window jumps far upward when its tilted title drag crosses the near edge
- where: src/layout/warp.ts:479 (unproject)
- scenario: In a 400×200 unclamped desktop with tilt 3, put a 250px-tall window at y=0. Grab its title band 10px below the top, then drag the captured pointer up to y=-50. The projected grab reverses direction once the window's bottom goes above the near edge. The inverse assumes the projection stays monotonic and selects the far-depth branch, turning a 60px drag into about 660 layout px.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: pane-relative projection can fold at the near edge
- confidence: sure

## A tilted grid divider loses each row's horizontal offset after a nested vertical swell
- where: src/layout/warp.ts:214 (mapResult)
- scenario: Give a grid two 100px rows and two 100px columns with a resizable column divider. Wrap it in a vertical swell with reach 100 and lift 40, then wrap that in tilt 1. Point at the first row's center in the swell's input space. The first row shifts 40px left and the second stays put, so their divider centers should be at x=60 and x=100 before tilt. The inner warp retains only y and h for each band, and the outer tilt splits the divider using the single whole-divider x=80 for both rows. Both handles miss their cell edges.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/grid/seams.ts
- size: design
- cause: transformed seam bands carry vertical geometry only
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

`src/layout/strip.ts` is absent at the frozen commit.

<!-- done: 5 findings, files read: 3 -->
