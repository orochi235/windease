## Overflowing shadow children are missed when the observed element is their host
- where: src/view-dom.ts:405 (pointOnDescendant)
- scenario: Observe a custom element with `over: 'panes'` and put an absolutely positioned child in its open shadow root that extends outside the host box. Over that extension the document returns the host. The function only descends through shadow roots containing the host itself, so it rejects the hit instead of recognizing the painted child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit testing stops at the observed element's own shadow boundary
- confidence: sure

## A 45-degree turn makes the empty corners of fragmented block bounds pointer-active
- where: src/view-dom.ts:438 (pointInElementBox)
- scenario: Observe a block split across two CSS columns inside an ancestor rotated 45 degrees. A pointer in an empty corner of either fragment's screen bounding box counts as over the block. The absolute matrix has a zero determinant, the line-size fallback only handles ordinary inlines, and an undefined fragment size accepts the whole bounding box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous fragment bounds fall back to an axis-aligned hit
- confidence: sure

## A nonuniform SVG viewBox distorts pointer mapping inside rotated HTML
- where: src/view-dom.ts:278 (linearTransform)
- scenario: Inside an SVG whose viewBox is stretched twice as far horizontally as vertically with `preserveAspectRatio="none"`, observe a square HTML element rotated 45 degrees inside a foreignObject. The CSS transform walk misses the SVG viewport scale, and fitting the resulting rotated bounds scales its matrix rows only after composing all ancestors. With another rotation outside the SVG, the omitted stretch lies between the two rotations and the row scaling cannot recover the actual edges or local pointer coordinates.
- evidence: read
- severity: low
- fix:
- size: design
- cause: SVG viewport mappings are absent from the ancestor transform walk
- confidence: likely

## A zoomed viewport reports the unzoomed trailing edge
- where: src/view.ts:87 (visibleRect)
- scenario: Zoom a 400px layout to scale 2 inside a 400px-wide clipping scroller. At zero scroll only layout x=0 through x=200 is visible, but the reported visible rectangle extends through x=400. A trailing sticky pane positioned with `shownRect` is sent to the trailing edge of that reported rectangle, outside the visible frame.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/container-host/dom.ts, src/container-host/compute.ts, src/container-host/strategy-calls.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: the visible rectangle converts its origin but has no independent clip extent to convert
- confidence: sure

## A drag moves both sidebars when a center ceiling has enlarged their saved widths
- where: src/workspace.ts:693 (scaledSiblings)
- scenario: In an 800px row with a center capped at 450px, give both sidebars saved widths of 100px. Arrangement draws both at 175px. Drag the left seam 25px farther right. Only the left width is saved at 200px, so the next ceiling fit distributes the remaining 50px over saved widths of 200px and 100px. The drawn widths become about 233px and 117px instead of 200px and 175px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture preserves siblings projected down but skips siblings projected up
- confidence: sure

## Dragging one sidebar moves the resize-locked sidebar opposite it
- where: src/workspace.ts:693 (scaledSiblings)
- scenario: Start with the locked variant of the scaled-down-sidebar test in src/workspace.test.ts. Both sidebars have 200px saved widths, and the center's 100px minimum leaves them 300px, so both draw at 150px. A 10px inward drag writes 140px to the left and keeps the locked right's saved 200px. Arrangement scales 140px and 200px into 300px again, drawing about 124px and 176px. The locked right should stay at 150px and the left should move by 10px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subsequent fitting treats the locked sibling's saved width as its held width
- confidence: sure

## A shared sidebar can make a feasible center-width range appear impossible
- where: src/workspace.ts:380 (workspaceSizing)
- scenario: A left sidebar spans two stacked centers. A right sidebar borders the top center only. Initially the top row is 200/400/200px and the bottom row is 200/400px. Both sidebars have 100px saved widths. The top center has a 400px maximum, so fitting raises both sidebars to 200px. The bottom center has a 450px minimum, which caps the shared left sidebar at 150px. The final clamp draws 150px and 200px, leaves the top center 450px, and suppresses the left handles as out of range. Widths of 150px and 250px satisfy both centers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared allocations are projected before bounds from all neighbors are applied
- confidence: sure

## A zero-width sidebar cannot take leftover space after the opposite sidebar hits its cap
- where: src/workspace.ts:529 (fitCeiling)
- scenario: In an 800px row with a center capped at 400px, save 100px for a left sidebar capped at 150px and 0px for a right sidebar capped at 300px. Zero is a supported saved size and can come from dragging a seam to its floor. Fitting gives the right column zero weight, so the left column stops at 150px with no allocation to the right. The pair bounds then force the right to 250px but still compute the left seam against a projected right width of zero, producing an impossible 400px minimum for the left and hiding that handle even after remeasurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-weight columns stay excluded after nonzero columns exhaust their capacity
- confidence: sure

## A stacked root's minimum width disappears when the root lacks a saved width
- where: src/workspace.ts:444 (columnExtent)
- scenario: Stack two 200px-wide tools to the left of a 300px-wide center capped at 300px. The upper tool has a saved width of 200px and the lower tool is auto-sized with a 200px minimum. The lower tool alone can keep the center at its maximum while the upper tool shrinks. Because the measured widths match, the solver treats the lower tool as mere stretch, discards it when computing the upper seam's bounds, and clamps the upper tool to a 200px minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the estimated width of an unsaved stacked root ignores its own floor
- confidence: sure

## Files read
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 9 findings, files read: 3 -->
