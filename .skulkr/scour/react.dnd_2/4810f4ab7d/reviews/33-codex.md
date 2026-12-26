## A placed pane hidden by CSS remains a structural drop target
- where: src/react/dnd/useDropIntentTarget.ts:411 (visibleDropChild)
- scenario: In a placed preset Zone with stackOnDrop, apply display: none to one Panel shell using its className while leaving the node lifecycle visible. The shell stays in the painted map and the hook uses its nonempty base placement. A drag over the now-empty slot can stack onto the invisible panel instead of inserting past the panes that are drawn.
- evidence: read
- severity: medium
- size: function
- cause: layout-based hit testing ignores display suppression
- confidence: sure

## A reorder grip can keep forcing inline-block after its CSS changes through a sibling
- where: src/react/dnd/useReorderSources.ts:313 (bindGripDisplay)
- scenario: Use a span reorder grip with a preceding toggle element and style it with `.expanded + [data-windease-handle] { display: block }`. It starts inline and gets the library's important inline-block rule. Toggling the sibling's class does not reach any attribute observer, so the grip stays inline-block and fails to take the full row until some unrelated watched change refreshes it.
- evidence: read
- severity: medium
- size: function
- cause: display observers miss sibling selector dependencies
- confidence: sure

## A custom row-grid drop resolver receives a different axis from its built-in resolver
- where: src/react/dnd/useDropIntentTarget.ts:1288 (useDropIntentTarget)
- scenario: Add a callback to an ordinary two-column placed grid with default row flow and no explicit axis. The callback sees axis y, even though resolve() scans along x and splits along y. A callback using the documented main axis to build cross-axis split bands instead builds them along the left and right edges.
- evidence: read
- severity: medium
- size: function
- cause: custom grid callbacks use a separate axis default
- confidence: sure

## An external tab strip loses its active selection when the stack body shrinks below one pixel
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Draw a stack with a 30px header in a 30px-high container during a resize, and draw the tab strip beside the Container using useStack. The active tab remains in the stack layout's placements with a zero-height body, so the same hook in the Container overlay reports it selected. The external strip instead gets an empty shownChildren answer and reports no active tab while the header is still visible.
- evidence: read
- severity: low
- size: function
- cause: tab selection uses the focus navigation size cutoff
- confidence: sure

## Wrapped flex insertion can use a different row from the one under the pointer
- where: src/react/dnd/useDropIntentTarget.ts:764 (flowDropResolver)
- scenario: In a flow Zone with flex-wrap, use four equal-width panes A, B, C and D, two per row, and set C's CSS order to -1 to feature it first. The visual rows are C/A and B/D. The resolver groups panes in A/B/C/D sequence and can treat A as a row by itself. Near the left edge of C, it offers the seam before A rather than the seam before C.
- evidence: read
- severity: medium
- size: function
- cause: wrapped lines are grouped in source order instead of flex order
- confidence: sure

## Watching undefined custom grips retains a name entry after the grip unmounts
- where: src/react/dnd/useReorderSources.ts:230 (watchUpgrades)
- scenario: An app previews extension cards with draggable chrome and renders each manifest's custom element tag before its extension loads. Browse and unmount previews for extensions whose definitions never load. Each distinct tag leaves an empty callback set in the window registry's map and an outstanding whenDefined reaction. The cache grows with every distinct previewed tag for the lifetime of that window.
- evidence: read
- severity: low
- size: function
- cause: pending definition tracking has no last-watcher eviction
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
