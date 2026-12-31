## Motion-path auto rotation takes a diagonal across a right-angle corner
- where: src/view-dom.ts:366 (pathDirection)
- scenario: Put a drop target on offset-path: path("M 0 0 L 100 0 L 100 100") with offset-distance: 50% and offset-rotate: auto. The two samples lie on different straight segments and produce a 45-degree rotation. The browser uses a segment tangent at the join, so the inverse frame gives wrong layout coordinates.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: centered secant across a discontinuous tangent
- confidence: sure

## Predicted focus geometry drops the slot's motion path
- where: src/view-dom.ts:506 (placementTransform)
- scenario: Style a pane's placement slot with a straight offset-path and offset-distance: 50%. Live element measurement includes the motion-path displacement in the bounding rect. When usePublishGeometry projects the pane from its layout placement, this helper returns no transform for the path alone, so the predicted focus target stays at the unshifted layout rect.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: placement projection omits the motion-path transform
- confidence: sure

## Predicted focus geometry misreads mixed percentage and pixel translations
- where: src/view-dom.ts:494 (along)
- scenario: Set translate: calc(50% + 8px) 0 on a 100px-wide pane slot. The computed individual translate retains the calculation. The focus projection parses the leading calc as zero, losing the 58px shift reported by the live bounding rect.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: length parser only handles a single number or percentage
- confidence: sure

## Auto-rotated circular motion paths are measured as unrotated
- where: src/view-dom.ts:391 (motionRotation)
- scenario: Put a rectangular drop target on offset-path: circle(60px) with the default offset-rotate: auto. On an arc where the tangent is oblique, the browser turns the box but pathDirection returns undefined and motionRotation returns identity. The box hit test then accepts points in the empty corners of the screen bounding box and the local pointer coordinates are wrong.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: automatic tangent lookup supports only ray and path functions
- confidence: sure

## Focus projection uses the old pane width for percentage translations in transform
- where: src/view-dom.ts:525 (placementTransform)
- scenario: Give a pane slot transform: translateX(50%) and transition its width from 100px to 200px when a gutter moves. The projected placement already has width 200px, but getComputedStyle resolves the transform to a matrix for the current, still transitioning width. The destination rect should include a 100px translation, yet the projection reads a translation near 50px at the start.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: resolved CSS transform matrix uses the live reference box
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

<!-- done: 5 findings, files read: 10 -->
