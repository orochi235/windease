## Drop hit-testing ignores visible content inside an overflow clip margin
- where: src/dnd/DragController.ts:155 (targetBounds)
- scenario: A host uses `overflow: clip; overflow-clip-margin: 16px` around an in-flow drop container extending past the padding edge. The browser paints the next 16px, but the controller clips the hit rectangle to the client box and rejects a pointer over that visible strip.
- evidence: read
- severity: low
- size: function
- cause: overflow clip edge treated as client edge
- confidence: sure

## A bounded body scroller can expose clipped targets to hit-testing
- where: src/dnd/DragController.ts:147 (targetBounds)
- scenario: Set `html { overflow: hidden }` and `body { height: 300px; overflow: auto }` so the body itself is a bounded scroller. An in-flow drop target extends below the body viewport. A pointer below the visible scrollport can still hit the clipped portion because the body is skipped unless it is explicitly supplied as `scrollEl`.
- evidence: read
- severity: low
- size: function
- cause: unconditional body clipping exemption
- confidence: sure

## An unboxed overflow ancestor makes its visible descendants undroppable
- where: src/dnd/DragController.ts:155 (targetBounds)
- scenario: A host changes a formerly boxed wrapper to `display: contents` while leaving its `overflow: hidden` style in place. Its in-flow drop target has a visible box, but the wrapper has no box and its client dimensions are zero. The ancestor loop intersects with that zero-size rectangle and drops the target from hit-testing.
- evidence: read
- severity: medium
- size: function
- cause: clipping a boxless ancestor
- confidence: sure

## Vertical right-to-left writing makes edge scrolling misread the horizontal limit
- where: src/dnd/DragController.ts:189 (scrollAxis)
- scenario: A Japanese vertical text panel uses `writing-mode: vertical-rl`, `direction: ltr`, and horizontal overflow. Its rightmost position is `scrollLeft === 0`, with the rest of its travel at negative offsets. Hold a drag at the right edge while it is already rightmost. The write is clamped at zero, but the fallback treats the positive overflow length as remaining travel and repeatedly schedules frames without moving.
- evidence: read
- severity: low
- size: function
- cause: reversed scroll range ignores writing mode
- confidence: sure

## Shadow scroll listeners retain removed roots for the entire drag
- where: src/dnd/DragController.ts:605 (bindWindowScroll)
- scenario: During a long drag, a virtualized host recycles drop targets in separate shadow roots. Each newly registered root is added to the listener set. Disposing the target or replacing its element leaves that detached root and its listener in the set until the drag ends, so retention grows with the number of recycled roots.
- evidence: read
- severity: low
- size: function
- cause: drag-wide root set without per-registration teardown
- confidence: sure

## Admission checks an in-page cell move against the wrong page
- where: src/dnd/DragEngine/accept/check.ts:259 (checkTargetPolicy)
- scenario: A two-column, one-row assigned pager has two panes on page 0 and one on page 1. With page 1 showing, drag its pane to its empty neighboring cell. Admission passes the same `sourceId` context used for a new arrival. `pageStrategy` omits that pane's page when counting the available pages, clamps the check to page 0, and asks the grid to admit three panes. The drop is rejected even though the same-parent cell commit would keep the pane on page 1.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/page.ts
- size: design
- cause: admission context does not distinguish residents from arrivals
- confidence: sure

## A cross-container acceptance check gives collapse policies the old destination order
- where: src/dnd/DragEngine/accept/prospective.ts:68 (prospectiveItems)
- scenario: A collapse policy gives an empty group a larger extent when it is the only child of a container, using `getNode(parentId).container.childOrder`. Drop an empty group into a container with one incumbent. The collapse policy sees the old one-child order during acceptance and gives the arrival the larger extent. The committed layout sees two children and gives it the smaller extent. The function supplies the projected order to the collapse lookup for a same-parent move only.
- evidence: read
- severity: medium
- size: function
- cause: destination record is projected only for reorders
- confidence: sure

## A transaction observer can supersede the release while the old drop still commits
- where: src/dnd/DragEngine/engine.ts:458 (commitDrop)
- scenario: With the default synchronous scheduler, a cross-container insert's `transaction.begin` listener supplies a newer pointer sample over a second registered target or outside both. The hover changes before the edit, but the first registration still exists and the gesture remains active. The commit guard approves the old candidate and moves the pane into the first target after the engine has already published the superseding sample.
- evidence: read
- severity: medium
- size: function
- cause: liveness guard tracks registration identity without tracking the offer
- confidence: sure

## A newly floated source can keep its floating metadata when stacked
- where: src/dnd/DragEngine/commit/drop.ts:54 (commitDrop)
- scenario: A headless host uses a floating strategy with an inner layout, supplies the strategy through `DragEngine.getStrategy`, and drops a tiled source onto a pane to create a tear-enabled stack. A `stackDrop` transaction-begin listener toggles the source's placement to `floating: true`. Acceptance recomputes the dock projection against the now-floating source, but `dropStack` was given the pre-transaction `undefined` source strategy. With no attached layout host or previous `floatNode` call, the store's generic wrap cleanup cannot discover that strategy. The tab lands carrying `floating: true`.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: new-stack docking is captured before transaction observers run
- confidence: sure

## Tear hover walks every source tab even when the destination has one item
- where: src/dnd/DragEngine/commit/tear.ts:120 (tearSizeReader)
- scenario: Drag a tab from a large stack with no explicit `tearSize` over its floating ancestor. Every pointer sample re-reads and filters all source tabs, reads their measurements and collapse state, and compares the resulting arrays before it can reuse the unchanged body size. Destination acceptance work grows with the unrelated source stack size even when the destination contains only that stack. A body-size change also runs source layout in the same path.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: source layout cache validates by rescanning all source tabs
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 10 findings, files read: 8 -->
