## Distinct unanswered resize offers accumulate for the life of a drag
- where: src/drag-log.ts:342 (chain)
- scenario: A controlled strip pane keeps its current size while its owner debounces resize proposals. Move the seam through distinct pixel widths before the owner writes back. Each distinct offer stays in the log and each new offer scans and copies the accumulated list. The work per pointer sample and retained history grow with the number of distinct unanswered samples.
- evidence: read
- severity: medium
- size: design
- cause: only equivalent unanswered offers are coalesced
- confidence: sure

## Cancel leaves an earlier controlled width in place after a cross-axis edit
- where: src/drag-log.ts:299 (putBack)
- scenario: A horizontal seam proposes widths 120 and 140 for a controlled pane initially at `{w:100,h:80}`. The owner asynchronously stores the earlier `{w:120,h:80}` after both proposals. The app then changes only height to 90. Cancel checks exact offer matches, finds none, and rebases against width 140. It keeps width 120 as if the app set it. It should restore width 100 while keeping height 90.
- evidence: read
- severity: medium
- size: function
- cause: partial ownership is checked against only the latest offer
- confidence: sure

## An earlier controlled resize answer can suppress the final resize report
- where: src/drag-log.ts:125 (watchAnswers)
- scenario: A controlled pane is offered widths 120 and 140. The queued write for 120 reaches the store after the offer for 140, but before pointerup. The placement event clears the outstanding 140 offer merely because it changes `size`. At pointerup `watchDragAnswers` sees nothing pending, so the owner's later write of 140 produces no `seam.resized` report for that change.
- evidence: read
- severity: medium
- size: function
- cause: a change to the same key settles any outstanding proposal
- confidence: sure

## Departure projection retains a temporary split width that unsplit removes
- where: src/drop-departure.ts:148 (projectPromotion)
- scenario: Split a turned pane with a preferred size in a mixed horizontal strip, using a perpendicular split so it gets wrapped. The wrapper receives a temporary fixed width for the turned slot. Move one of the two children out. The projection gives the survivor that width, but the real unsplit strips the temporary request through `captureSlot` in `src/store/replace-slot.ts`. The projected layout can use a fixed width where the actual survivor is sized by its own hints.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: the projection copies slot placement without stripping the temporary split request
- confidence: sure

## A shadow slot used as a drop target has no bounds for its assigned contents
- where: src/element-frame.ts:96 (dropRect)
- scenario: Register a connected shadow-root `<slot>` as a target through `DragController.registerDropTarget`, with a visible light-DOM pane assigned to it and no fallback children. The slot has `display: contents`. The range over its DOM children is empty because the assigned pane is a child of the host. Hover therefore rejects the target even inside the visible pane.
- evidence: read
- severity: low
- size: function
- cause: range measurement follows DOM children instead of assigned slot content
- confidence: sure

## Files read

src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts
src/errors.ts
src/events.ts
<!-- done: 5 findings, files read: 5 -->
