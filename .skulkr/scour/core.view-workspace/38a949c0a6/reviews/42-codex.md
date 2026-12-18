## Importing core reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Importing the core package in a browser with no trace override reads window availability and localStorage during module initialization. The trace configuration reader belongs at the browser adapter boundary under the core's DOM-independence rule.
- evidence: read
- severity: low
- fix: src/trace.ts, browser adapter entry point
- size: design
- cause: browser configuration in the core initializer
- confidence: sure

## Nested 3D rotations are flattened before they can cancel
- where: src/view-dom.ts:245 (linearTransform)
- scenario: A DOM frame with rotateY(45deg) and a preserve-3d ancestor with rotateY(-45deg) is flat on screen again. With a 2D rotation above that pair, the adapter carries a spurious horizontal compression into the outer rotation. Recovering two output-axis gains from the bounding rect cannot restore the resulting basis vectors, so layoutPointIn can return the wrong local point and pointInElementBox can misclassify hits.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: discarding depth at every ancestor
- confidence: sure

## A workspace can alternate forever between two sets of sidebar widths
- where: src/workspace.ts:631 (arrangeWorkspace)
- scenario: Restore two 400px saved sidebars around a flexible center whose minimum is 200px. In an 800px workspace with measured widths 200/400/200 and one seam per sidebar, each pair independently allows its sidebar to grow to 400px. The resulting 400/0/400 measurement makes each pair independently cap its sidebar at 200px, recreating the original measurements. The React workspace remeasures after each commit and can keep rendering the two layouts instead of settling on widths that jointly leave the center its minimum.
- evidence: read
- severity: high
- fix: src/workspace.ts
- size: design
- cause: independent render-time limits spend the same flexible space twice
- confidence: sure

## Seams for the same roots on different axes share a dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: A responsive workspace declares an x seam and a y seam between the same two roots. When the roots stack with a gap, only the y seam has cross-axis overlap and is drawn. Both declarations have the same ID, so dispatch finds the earlier x seam and rejects the drag for lack of geometry. The drawn y seam should resize the height. The same ID also survives a change from sizes: 'before' to sizes: 'after', so a queued event from a direct adapter can resize the opposite root after reconfiguration.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: affordance identity omits the axis and sized endpoint
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 4 findings, files read: 5 -->
