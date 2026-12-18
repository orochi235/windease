## A stationary hover stays on a target after its CSS geometry moves
- where: src/react/dnd/useDropTarget.ts:93 (useDropRegistration)
- scenario: Hold a drag over a registered, visible target, then toggle a class on its wrapper that translates it away from the cursor. The observer runs, but the target element and its ancestry are the same, so it skips the geometry refresh. The old target keeps its hover feedback until another pointer or scroll sample, even though a fresh hit-test would miss it.
- evidence: read
- severity: medium
- size: function
- cause: mutation refresh checks eligibility and ancestry but ignores bounds changes
- confidence: sure

## A detached target stops being watched from the document it can rejoin
- where: src/react/dnd/useDropTarget.ts:105 (useDropRegistration)
- scenario: A consumer registers a target with a ref to an element managed by an imperative widget. During a drag the widget removes the element and then reinserts the same element under a different parent in a later task, under the stationary pointer. Removal refreshes hover and rebuilds the observer on the detached ancestry alone. The insertion changes the new parent, which is unobserved, so the reconnected target fails to reclaim the hover until resampled.
- evidence: read
- severity: low
- size: function
- cause: detached ancestry replaces the connected observation scope
- confidence: sure

## Reorder touch policy misses grips assigned through a slot
- where: src/react/dnd/useReorderSources.ts:230 (bindHandlePolicy)
- scenario: In a shadow-root React tree a child with `reorder: 'handle'` renders a slot, and the consumer supplies an assigned light-DOM element with `data-windease-handle`. The composed event path reaches the reorder wrapper and the handle works with a mouse. The touch-policy scan walks DOM descendants and shadow roots only, so it never marks the assigned grip. On a scrollable page a finger moving on that grip can scroll and cancel the reorder instead of starting it.
- evidence: read
- severity: medium
- size: function
- cause: touch binding traverses DOM descendants while press handling uses the composed tree
- confidence: sure

## A wrapped flex drop stacks onto the pane behind the cursor
- where: src/react/dnd/useDropIntentTarget.ts:466 (flowDropIntent)
- scenario: Render a flow container with wrapping flex rows, two full-width 50px panes, and a negative bottom margin that overlaps the first pane's bottom 20px with the second pane. Enable stackOnDrop and drag over the horizontal center of the overlap. Both tracks contain the cross coordinate, but the first track wins and only its entries are passed to the stacking hit-test. The drop stacks onto the first pane even though the later pane paints over it.
- evidence: read
- severity: low
- size: function
- cause: wrapped flex restricts restructuring hit-tests to the first containing track
- confidence: sure

## A flowed stack reports the first page's tab as active outside its layout
- where: src/react/dnd/useStack.ts:82 (useStack)
- scenario: Register pageStrategy(stackStrategy) with mode 'flowed', add visible tabs A and B, and switch the pager to page 1. A tab strip using useStack beside the Container has no scoped placements. The fallback passes both items to the bare stack strategy, which selects A by default, while the pager actually shows B. The strip highlights the wrong tab.
- evidence: read
- severity: medium
- size: function
- cause: the fallback uses the inner stack selection without the outer pager's state and geometry
- confidence: sure

## A text-only display-contents grip leaves touch reorder without a touch-action box
- where: src/react/dnd/useReorderSources.ts:146 (bindGripDisplay)
- scenario: Mark a text-only span styled display: contents as the grip of a reorder: 'handle' child. Its text is rendered and the grip can be on the event path, but there is no element child for prepareContents to mark, and the grip itself generates no box. A finger move can start page scrolling and cancel the press instead of dragging the child.
- evidence: read
- severity: low
- size: function
- cause: the display-contents fallback handles element children only
- confidence: likely

## A sticky pane takes split and stack drops through a floating pane above it
- where: src/react/dnd/useDropIntentTarget.ts:765 (useDropIntentTarget)
- scenario: Use floatingStrategy(stripStrategy) with a sticky tiled pane and a free-floating pane positioned over it. Enable stackOnDrop and drag an external pane over a point inside the center bands of both. The floating strategy paints the free pane above the tiled layer, but the resolver chooses the sticky pane from a sticky-only depth scan and then passes only that pane to the stack hit-test. The drop stacks onto the obscured pane. Split bands have the same depth-selection problem.
- evidence: read
- severity: medium
- size: function
- cause: sticky seam selection discards higher nonsticky restructuring targets
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
