## Flow drop seams use the display and position of a boxless pane
- where: src/react/dnd/useDropIntentTarget.ts:444 (getDropIntent)
- scenario: In a CSS grid flow Zone, give one Panel display: contents and put a position: absolute box inside it. The resolver measures the absolute box through paneBox, then tests the position of the boxless Panel to decide whether that measurement belongs in the grid. The absolute box can become a grid seam anchor despite taking no grid slot. The same mismatch affects lone inline pane inference at line 386: a boxless Panel with a single inline-block child gets the block axis in normal flow even though its measured content runs on the inline axis.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: flow participation is tested on a boxless wrapper
- confidence: sure

## Sticky seam hit-testing mixes base rectangles with preview sticky membership
- where: src/react/dnd/useDropIntentTarget.ts:426 (getDropIntent)
- scenario: In a scrollable grid, give an existing cell placement.sticky and begin an ordinary insert preview that displaces it out of a capped grid. The preview's sticky map loses that cell, while samplePanes restores its base rectangle for hit-testing. Subsequent samples of its frozen row treat it as a scrolling member, so the insertion seam can change solely because the preview appeared. The layer and gutter decisions should use the same sticky membership as the rectangles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live sticky map used with base layout
- confidence: likely

## A lock taken in a mounting child's layout effect leaves its reorder grip claiming touches
- where: src/react/dnd/useReorderSources.ts:575 (useReorderSources)
- scenario: In a throttled store, mount a Container for an existing reorder-enabled parent and render pane chrome that calls store.setLock(id, { move: true }) in its mount layout effect. The wrapper was rendered from the unlocked state, and the child effect runs before the Container subscribes to lock events. The mode and touch-scroll snapshots do not change, so until the pane publishes or the Container renders again, the wrapper keeps its touch-action or claim markers while its pointer handler already refuses the locked pane. A touch there cannot drag or scroll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event-only lock subscription misses changes between render and subscription
- confidence: sure

## An important authored inline display defeats the touch box for a reorder grip
- where: src/react/dnd/useReorderSources.ts:393 (bindGripDisplay)
- scenario: Give a marked span in a reorder: 'handle' panel a rule such as .toolbar .grip { display: inline !important }. The binder detects ordinary inline display and adds the inline-grip mark, but the shipped important selector loses to the author's more specific selector. The span remains a non-replaced inline box, so its touch-action does not claim a swipe and the browser can cancel the reorder with a scroll.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: box correction relies on stylesheet specificity
- confidence: sure

## A paged strip uses its unpublished new axis to hit-test its old layout
- where: src/react/dnd/useDropIntentTarget.ts:236 (arrangement)
- scenario: In a store with notifyMs, change a mounted paged strip's inner.axis from x to y while dragging over its side-by-side panes. Before publication, those panes and the base layout are still horizontal, but arrangement reads the new inner axis from truth. A pointer near the left edge of the first pane now picks a vertical seam, and releasing before publication can commit at the wrong slot. Axis inference should describe the geometry being sampled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truth arrangement applied to published geometry
- confidence: sure

## Files read
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts
src/react/dnd/watchDragLocks.ts

<!-- done: 5 findings, files read: 7 -->
