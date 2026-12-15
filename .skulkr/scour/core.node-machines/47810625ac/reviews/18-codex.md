## The core pixel-ratio observer reads browser globals
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host imports the observer and subscribes in a browser → the core module reads window.devicePixelRatio and installs browser media-query listeners. The browser observation belongs in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: design
- cause: browser observation lives in a core module
- confidence: sure

## A cross-parent drop can remove its own projected wrapper
- where: src/pinning.ts:167 (projectWrappedOrder)
- scenario: Drag a node with ID `editor:wrap` from another parent onto an unpinned node with ID `editor` for a wrapping drop. The destination order excludes the source ID, so the synthetic wrapper takes that same ID. Removing departing IDs then removes the synthetic wrapper, and restoring its slot throws `pin-nonmember`. The acceptance projection should retain the new wrapper while removing the departing source.
- evidence: read
- severity: medium
- size: line
- cause: the temporary ID can collide with an ID in the departure set
- confidence: sure

## A saved move can still target a tab that the layout has withheld
- where: src/move.ts:227 (applyMove)
- scenario: Resolve a transfer toward the active tab in another stack, then select a different tab without changing child order before applying the plan. The old tab remains lifecycle-visible and passes `isFocusable`, so the move still commits against that tab's slot. The plan should be refused when its destination is no longer shown.
- evidence: read
- severity: medium
- size: function
- cause: destination revalidation checks lifecycle visibility alone
- confidence: sure

## A saved rightward reorder can move the pane left
- where: src/move.ts:205 (applyMove)
- scenario: In a row ordered `[a,b,c,d]`, resolve a rightward move of `b` toward `c` at index 2. Before applying it, a host reorder changes the row to `[a,d,c,b]`. The destination checks still pass because `c` stayed at index 2, so applying the old plan pulls `b` left. A saved directional move should be refused when its source order has changed enough to reverse the move.
- evidence: read
- severity: low
- size: design
- cause: a reorder plan records its destination but loses its source slot and direction
- confidence: sure

## Transfer plans advertise the slot before the source group prunes
- where: src/move.ts:156 (resolveMove)
- scenario: An outer row holds an auto-pruning group followed by a focusable pane. Resolve a move from the group's only child toward that pane. The plan advertises index 1, but applying it empties and removes the group, leaving the moved child at index 0. The advertised destination should account for the same departure cleanup as the committed order.
- evidence: read
- severity: low
- size: function
- cause: slot projection stops before structural departure cleanup
- confidence: sure

## Overflow documentation gives conflicting units for the right and bottom
- where: src/layout-types.ts:370 (Overflow)
- scenario: A custom strategy lays out 540 pixels of content in a 500-pixel viewport and follows the type comment that calls `w` the right edge, returning `w: 540`. The React host adds 540 to the 500-pixel viewport and creates a 1040-pixel scroll frame. The documented value should be the 40 pixels beyond the viewport.
- evidence: read
- severity: low
- size: line
- cause: the type comment calls excess extents edge coordinates
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 6 findings, files read: 13 -->
