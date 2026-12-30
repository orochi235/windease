## A boxless pane with one inline child gets a vertical insertion seam
- where: src/react/dnd/useDropIntentTarget.ts:1559 (useDropIntentTarget)
- scenario: In a horizontal-writing flow Zone with no declared axis, render one pane as `display: contents` with a single visible inline span and drag in a pane from another Zone. The DOM probe finds the span and measures its inline box, but the single-pane axis hint reads `display` from the boxless pane. Both the left and right halves of the span then resolve to the same insertion index at a fixed height. The seam should run before and after the inline box along the horizontal axis.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: inline axis inferred from a boxless wrapper
- confidence: sure

## Wrapped inline panes can stack onto empty space inside their bounding rectangle
- where: src/react/dnd/useDropIntentTarget.ts:1591 (useDropIntentTarget)
- scenario: In a CSS-flow Zone with stacking enabled, let an inline pane start near the right of one line and wrap so its short final fragment ends near the left of the next line. A pointer in the blank space after that last fragment, within the center bands of the pane's overall bounding rectangle, can resolve to `stack` onto the pane. The resolver only records separate pieces for multiple nodes or text nodes, so it treats that one fragmented inline element as occupying every corner of the union.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: element fragments collapsed into one hit box
- confidence: sure

## A calculated CSS grid gap makes drops in a row's empty area jump to the next row
- where: src/react/dnd/useDropIntentTarget.ts:948 (cssGridTracks)
- scenario: Use a 220px-high CSS-flow grid with two columns, two 80px rows, centered 20px-high items, and `row-gap: calc(5% + 8px)`. Drop at y=60px, left of the first item's midpoint. The pointer is still in the first row, but the mixed-unit computed gap is rejected. The fallback measures the first row only across its items' y=30–50px boxes and selects the seam before the next row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: mixed-unit gaps discard the computed track geometry
- confidence: sure

## The grid drop sampler can retain removed panes after drops are disabled
- where: src/react/dnd/useDropIntentTarget.ts:1641 (useDropIntentTarget)
- scenario: Sample a drag over a CSS-grid Zone and then set `acceptsDrops` to false and remove its panes while the Zone stays mounted. The target is unregistered, but the memoized target's last geometry still holds each sampled pane's live computed style. In browsers where that style retains its element, the removed panes stay reachable until the memo is replaced or the Zone unmounts.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: persistent geometry sample holds live computed styles
- confidence: likely

## An absolutely positioned CSS-grid pane can invent a row for insertions
- where: src/react/dnd/useDropIntentTarget.ts:1217 (flowDropResolver)
- scenario: In a two-column flow grid, place pane C first in store order but give it `position: absolute; top: 150px`, below the last grid row. Let ordinary panes A and B fill the first row. The grid resolver passes C to the occupied-track probe even though CSS removed it from grid flow. With C outside the grid tracks, the probe falls back to its bounding box as another row. An insertion at y=160px to the left of C's midpoint then resolves before C instead of after the last in-flow row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: out-of-flow panes included in grid track inference
- confidence: sure

## A hover-triggered display change can leave a grip forced to inline-block
- where: src/react/dnd/useReorderSources.ts:274 (gripDisplayWatch)
- scenario: Style a marked reorder grip as `display: inline` at rest and `display: inline-flex` while its row is hovered. The library sets an important inline-block rule at mount so the grip can carry touch-action. Entering the row triggers neither a watched style input nor a resize of an observed query container. The inline-block rule remains and prevents the grip and its children from taking the intended flex layout on hover.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: grip display observation misses hover state changes
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 6 findings, files read: 6 -->
