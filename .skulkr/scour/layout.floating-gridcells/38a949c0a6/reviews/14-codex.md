## Fill snapping misses frozen grid panes until the floating window is already snapped to them
- where: src/layout/floating.ts:239 (dragFill)
- scenario: Wrap a one-column scrolling grid with a 50 px sticky header in floatingStrategy and use snap: 'fill'. Scroll down 100 px, then drag a free floating window over the header at content y=120. The header draws at y=100–150, but paneAt still sees it at y=0–50 and can fill the scrolling row behind it. The drag should fill the header under the pointer. The same mismatch occurs when dragging from one filled pane into a different frozen pane because only the current fill target gets its sticky displacement applied.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: fill hit testing only adjusts the current pane and lacks the scroll geometry for other panes
- confidence: sure

## Wrapping a cursor-driven preview converts it into an append
- where: src/layout/forward.ts:379 (forwardPreview)
- scenario: A custom strategy implements the documented getDropPreview contract by choosing a slot from cursor when insertIndex is undefined. Call its preview through floatingStrategy with a tiled arrival, no index, and the cursor over the first slot. The wrapper appends the item to its draft and forwards that draft position as an explicit index, so the inner strategy draws it at the end. The inner strategy should receive an undefined index so it can choose the slot from cursor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthesized draft index replaces absent requested index
- confidence: sure

## Filtered affordance dispatch gives the inner strategy hidden slots from the outer layout
- where: src/layout/forward.ts:227 (forwardInner)
- scenario: Wrap a strategy whose dispatchAffordance uses hidden.before to find the visible neighbor to a hidden pane. Put a floating child before that hidden pane and a tiled child after it. Floating layout projects the hidden pane at before=0 in the tiled frame, but the forwarded dispatch supplies the original before=1 with only the single tiled item, so the hook finds no following neighbor. Dispatch should see the same hidden children and slot indices as the layout that produced the affordance.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout/desktop/strategy.ts, src/layout/page.ts
- size: design
- cause: dispatch forwards the hidden list unchanged while projecting visible items
- confidence: sure

## A tiled grid resize handle can intercept clicks through the floating window above it
- where: src/layout/floating.ts:408 (compose)
- scenario: Overlay one ordinary floating window with a short title band on a sticky grid header that exposes a span-resize handle. The grid raises the handle one z level above its sticky pane. Floating starts one z level above the highest tiled pane, so the resize handle can tie the floating window and paint after its body in Container. Pressing a button over the covered seam can start the grid resize. The tiled handle should stay beneath the floating window.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: floating depth starts above tiled placements but ignores tiled affordance depths
- confidence: sure

## Corner-snapped floating windows leave their frozen panes behind on scroll
- where: src/layout/floating.ts:434 (compose)
- scenario: Use floatingStrategy(gridStrategy) with snapToPanes and snap a window to the top-right of a sticky header cell away from the container's own corners. Scroll vertically. The grid header moves in content coordinates to remain visible, but floating copies sticky insets only for fill and the corner-snapped window scrolls away. Its displayed corner should follow the header it is anchored to.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pane sticky displacement is carried only by fill anchors
- confidence: sure

## A floating arrival moves the strip’s hidden-pane reveal handle during preview
- where: src/layout/forward.ts:392 (forwardPreview)
- scenario: In floatingStrategy, start with tiled A and B and a hidden tiled pane between them. Use a custom inner strategy that delegates layout to stripStrategy and also supplies a fast preview hook, then preview a floating arrival before A. The draft starts with the new floating item, but hidden.before is still 1. The wrapper counts only that floating item in the prefix, so the inner regular layout sees before=0 and draws the reveal before A. The reveal should stay between A and B because the arrival adds nothing to the tile row.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: design
- cause: a splice changes visible slot indices while hidden slots are reused across frames
- confidence: sure

## A zero-size measurement overrides a valid floating fallback size
- where: src/layout/floating.ts:151 (sizeOf)
- scenario: Give a content-sized floating panel preferredSize { w: 240, h: 120 }, and let its unpadded content temporarily be empty while data loads. The repository's ResizeObserver adapter records a zero height. The panel initially renders at its preferred size, then sizeOf selects the zero-height measurement and compose withholds the panel and its chrome. The valid preferred size should keep the panel visible while the measurement cannot size it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement presence outranks usability
- confidence: sure

## A wrapping fast preview rejects a reorder drawn by its regular layout
- where: src/layout/forward.ts:395 (forwardPreview)
- scenario: Wrap a custom tiling strategy in floatingStrategy. Its fast hook handles arrivals but returns null for reorders, delegating to regular layout. Its regular layout draws children in input order and leaves isPreview unset. A same-parent reorder from [A, B] to [B, A] visibly changes the tiled placements. The host's canonical path recognizes this geometry change, but the wrapper returns accepted=false because its fallback only infers previews for arrivals. The same reorder should be recognized through the wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fast wrapper bypasses the host's same-parent preview inference
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
<!-- done: 8 findings, files read: 4 -->
