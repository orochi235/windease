## Motion-path rotation is omitted from placement-based focus geometry
- where: src/view-dom.ts:513 (placementTransform)
- scenario: A pane slot styled with `offset-path: path("M 0 0 L 0 100")` and the default `offset-rotate: auto` is drawn turned 90 degrees and can be translated along the path. The placement-based focus bounds ignore both effects, so spatial navigation can rank the pane at the wrong position. Even adding a regular transform only makes the function apply that regular transform.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts if the projection needs measured slot geometry
- size: function
- cause: placement projection omits the motion-path transform
- confidence: sure

## Automatic rotation on basic-shape motion paths is measured as zero
- where: src/view-dom.ts:366 (pathDirection)
- scenario: A drop target with `offset-path: circle(100px)` and `offset-distance: 0%` uses the default `offset-rotate: auto` and faces along the circle's tangent. The transform walk treats it as unrotated because only `path()` and `ray()` are recognized. Its bounding rectangle then gets interpreted as an axis-aligned layout box, so points in the measured box map to the wrong layout axes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: motion-path direction parser omits basic shapes
- confidence: sure

## A calculated slot translation disappears from focus geometry
- where: src/view-dom.ts:501 (along)
- scenario: A pane slot uses `translate: calc(50% + 10px) 0` and is 200px wide. The browser draws it 110px to the right. The focus projection splits the CSS value inside the calculation and parses `calc(50%` as zero, so directional focus uses the untranslated position.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: whitespace splitting and parseFloat cannot resolve mixed length-percentage values
- confidence: sure

## A nested SVG's CSS percentage size is replaced by its attribute size
- where: src/view-dom.ts:661 (ownBox)
- scenario: An outer SVG is 400 units wide and a nested SVG with a 100-unit viewBox has `width="400"` overridden by `style="width: 50%; height: 100px"`. The nested viewport is 200 units wide. Computed CSS keeps the percentage, but the measurement falls back to the 400-unit attribute. The drop layout extent is computed from the wrong viewport size. Under a rotated ancestor the reconstructed border origin also shifts because it subtracts half the wrong width from the measured center.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unresolved CSS percentages fall back to unrelated SVG attributes
- confidence: sure

## Calculated motion-path distances are measured at the start of the path
- where: src/view-dom.ts:379 (pathDirection)
- scenario: A drop target follows `offset-path: path("M 0 0 H 100 V 100")` with `offset-distance: calc(50% + 20px)` and automatic rotation. It is 120px along the path and faces down. Parsing the computed mixed length-percentage with `parseFloat` yields a fallback distance of zero, so drop coordinates are measured on the first segment's horizontal axes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: mixed length-percentage distances are parsed as bare numbers
- confidence: sure

## A wrapped inline's screen bounds distort its pointer coordinate frame under rotation
- where: src/view-dom.ts:710 (cssBoxTransform)
- scenario: A drop target is a span whose first line is 100px wide and whose next line is only 20px wide. An ancestor rotates it 45 degrees. The union of the rotated fragments is shorter on the screen y axis than the rotated 100px-wide rectangle spanning both lines. The converter divides those extents and treats the difference as a y scale, so its local drop coordinates disagree with the applied rotation.
- evidence: read
- severity: medium
- fix: src/element-frame.ts if the frame delegates to fragment measurement
- size: function
- cause: rectangular bounds are used to calibrate a fragmented box
- confidence: sure

## Content-box transform references are ignored in placed pane geometry
- where: src/view-dom.ts:575 (placementTransform)
- scenario: A 200px-wide pane slot with 20px padding on each side uses `box-sizing: border-box; transform-box: content-box; translate: 50% 0`. It draws an 80px translation from the 160px content extent, but the projected keyboard-focus rectangle moves 100px because the percentage is evaluated against the full placement width.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: percentage translation always uses the full placement size
- confidence: sure

## Files read

src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-getter.ts
src/strategy-state.ts
src/tear.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts

<!-- done: 7 findings, files read: 10 -->
