## Importing core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: A browser host imports the core without setting WINDEASE_TRACE → module initialization reads localStorage even if the host never enables diagnostics. Under the core boundary in the review brief, the browser setting should be read by an adapter and passed into configureTrace.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: design
- cause: browser configuration discovery in core initialization
- confidence: sure

## A CSS scale reflection is read as a positive scale
- where: src/view-dom.ts:85 (linearTransform), src/view-dom.ts:45 (measuredScale)
- scenario: A host applies `scale: -1 1` to a container or its ancestor using the CSS individual transform property → the bounding width stays positive and computed `transform` is `none`, so elementScale returns positive x. A handle dragged to the right then increases the layout x coordinate even though the reflected layout runs in the opposite direction. The equivalent `transform: scaleX(-1)` reverses the delta correctly.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: individual transform properties omitted from matrix composition
- confidence: sure

## Rotated focus geometry loses the host's CSS zoom
- where: src/view-dom.ts:107 (elementTransform)
- scenario: A host puts a container with `transform: rotate(90deg)` under a wrapper with `zoom: 2` → the rotated branch projects children with the rotation matrix alone. A 40 by 20 child publishes focus bounds of 20 by 40 through usePublishGeometry when it is drawn at 40 by 80, with offsets also calculated at the wrong scale.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: CSS zoom is measured only on the positive axis-aligned path
- confidence: sure

## The frozen identity view is exported as writable
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: A host initializes a mutable view with `const view = IDENTITY_VIEW` and then sets `view.x = 30` to pan → this typechecks and throws in an ES module. The exported type should reject the assignment.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: mutable annotation and assertion erase the frozen value's readonly type
- confidence: sure

## Seams on different axes between the same roots dispatch to the first seam
- where: src/workspace.ts:81 (seamId), src/workspace.ts:468 (dispatchWorkspaceSeam)
- scenario: A host arranges two overlapping root boxes in a discretionary layout and declares a horizontal and vertical resize handle between the same pair → arrangeWorkspace emits both with the same ID. A vertical drag on the second can be ignored if its x delta is zero, or can resize the width if it has an x delta, because dispatch looks up the first seam.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: seam identity includes the endpoint pair but omits the axis
- confidence: sure

## A removed workspace root can still be resized through an old measurement
- where: src/workspace.ts:179 (resolveSeam), src/workspace.ts:460 (dispatchWorkspaceSeam)
- scenario: A host removes a root from the workspace while keeping it registered in the store, reusing its measurement map until the next measurement and leaving the seam declaration in place → the seam is still emitted and a drag writes hints.size to a node outside the workspace. Current workspace membership should invalidate the seam even while old rects are available.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: seam validation checks store membership and measurements without checking the workspace root list
- confidence: sure

## Focus bounds for a reflected box use a rounded layout origin
- where: src/view-dom.ts:119 (elementTransform)
- scenario: A 100.5px-wide container sits under `transform: scaleX(-2)` → its screen bounding box is 201px wide. elementTransform reconstructs the origin using the rounded offsetWidth of 101px, so every child's published focus box is shifted 1px on x. The underlying box width is available at fractional precision through computed style, as measuredScale already uses.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reflected and rotated projection reconstructs the origin from integer offset metrics
- confidence: sure

## Transforms above a shadow root are missed when mapping focus and reflected pointers
- where: src/view-dom.ts:89 (linearTransform)
- scenario: A host mounts a windease React tree in a shadow root and applies `transform: scaleX(-1)` to the shadow host → the ancestor walk ends at the shadow boundary because the shadow root's top element has no parentElement. elementScale uses the unsigned bounding width and drag deltas run backward. The same walk omits a rotation on the host when projecting child focus rectangles.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the transform walk does not traverse from a shadow root to its host
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent at the frozen commit. The implementation is under `src/throttle/`.

<!-- done: 8 findings, files read: 6 -->
