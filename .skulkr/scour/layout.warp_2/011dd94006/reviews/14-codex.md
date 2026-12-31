## Swell leaves the stack tab band unscaled along a collapsed body axis
- where: src/layout/warp/map-result.ts:72 (rectInFrame)
- scenario: Lay out a 200×40 stack with a 40px top header under a horizontal swell with gain 2 and the pointer at x=100. The stack gives its active body zero height and attaches the full-height tab band to it through `channelRects`. Swell doubles the cross-axis scale at the body center, but mapping the attached band sees zero height before and after and substitutes scale 1. The band grows across the main axis while staying 40px tall, even though the pane's cross-axis transform would draw it 80px tall.
- evidence: read
- severity: low
- fix: src/layout/warp/swell.ts
- size: design
- cause: frame dimensions lose the scale on a collapsed axis
- confidence: sure

## Tilt inverts a tall custom vertical grip at the wrong depth
- where: src/layout/warp/tilt.ts:275 (tilt.invertAffordance)
- scenario: Wrap a custom strategy with `tilt({ tilt: 1 })` in a 400px-tall viewport. Give it an unowned 100px-tall `resize-y` grip at y=100 whose reducer moves the grip by the forwarded dy. Tilt draws the grip using its bottom edge at y=200, but inverts a drag using the point projection of y=150, its center. Starting at the drawn center and dragging down 30px forwards about 42px of flat travel instead of about 39px, so the grip moves past the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inverse uses point depth instead of grip frame depth
- confidence: sure

## Swell can turn a one-pixel desktop drag into a large jump
- where: src/layout/warp/swell.ts:240 (swell translation inverse)
- scenario: A headless host lays out a draggable desktop pane at x=100 with width 100 under `swell({ gain: 2, reach: 100 })`. It keeps the deformation pointer at x=0 and dispatches a title-bar drag from drawn x=200 to x=201, sending point, dx, dy and the fixed layoutPointer without the optional grabRatio. The visible pane spans x=150 to x=250, so the press is halfway across it. The inverse instead reconstructs the press with the swell centered on x=200, where the press falls on the right edge. It solves for that edge to reach x=201 and sends about −49px of flat motion for the 1px rightward drag.
- evidence: read
- severity: medium
- fix: src/layout/warp/invert.ts
- size: function
- cause: inferred press ratio uses the grip as the old deformation pointer
- confidence: sure

## Tilt pushes adjacent frozen columns apart before scrolling
- where: src/layout/warp/map-result.ts:443 (stickyShift)
- scenario: In a 400px-tall grid, put two x-sticky 100px-wide cells in a 100px-tall top row with a 20px gap and no padding. Apply `tilt({ tilt: 1, vanishX: 0 })`. The cells draw at scale 4/7, so the second placement starts at x≈68.57. The sticky inset adds the full 20px flat gap to the scaled first width and starts the cell at x≈77.14. At scroll x=0, `shownRect` already pushes that cell 8.57px past its projected placement. The cells should retain their projected gap until scrolling reaches them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restacking scales the preceding pane but carries its gap in flat pixels
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 4 findings, files read: 5 -->
