## A collapsed zoom target blocks drops into the stack body that is actually shown
- where: src/dnd/DragEngine/tree.ts:35 (dropBranchVisible)
- scenario: Configure a stack with activeId B and zoom A. Let A be an empty container that collapsePolicy collapses, and give B a nested drop target. Stack layout supplies A's collapse data, so zoomedOf declines A and shows B. The hit test maps tabs to bare layout items, selects A as zoomed, and skips B's target even within its live bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack visibility is reconstructed without collapse inputs
- confidence: sure

## Drop hit testing scans an assigned page's entire child list once per tab
- where: src/dnd/DragEngine/tree.ts:35 (dropBranchVisible)
- scenario: Use pageStrategy(stackStrategy) with assigned pages and drag over a target in the shown tab. For N visible children across the pages, the filter calls stack.includes for each child, and each of those calls rebuilds and filters the full sibling list to determine page membership. Every pointer sample pays quadratic work to determine one shown tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-tab membership checks rebuild the page projection
- confidence: sure

## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer), src/dnd/insertionIndex.ts:75 (childRectsForContainer)
- scenario: A consumer using the core entry point finds childRectsForContainer alongside the pure midpoint resolver. The implementation queries the element tree and measures bounding rectangles in a core module. The project requires those reads to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/presets.dropIntent.test.tsx
- size: design
- cause: DOM measurement shares a module with pure insertion math
- confidence: sure

## Paint-stack hit testing reads the DOM outside a DOM adapter
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: Drag over two overlapping targets at the same depth. The controller calls topmostAt, which walks DOM roots and calls elementsFromPoint in a non-adapter module. The project requires the browser hit test to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts, src/dnd/paint-stack.test.ts
- size: design
- cause: browser paint hit testing lives outside an adapter module
- confidence: sure

## The documented headless engine accepts drops beyond a built-in strategy's capacity
- where: src/dnd/DragEngine/tree.ts:64 (dropStrategyAt)
- scenario: Follow the README's new DragEngine(store) example with a destination strip configured with maxItems: 1 and an existing visible child. Without a mounted ContainerHost or an explicit lookup, dropStrategyAt returns undefined, so the second child is accepted and moved into a strip that cannot place it. The documented headless path promises the same acceptance logic as the DOM controller.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: drop strategy lookup omits registered headless and built-in fallback strategies
- confidence: sure

## Flowed pages reject drops into a stack tab on the displayed page
- where: src/dnd/DragEngine/tree.ts:32 (dropBranchVisible)
- scenario: Use pageStrategy(stackStrategy) with mode: 'flowed', two container tabs A and B, and no activeId. The stack leaves the second item unplaced, so the pager puts B on page 1. Switch to page 1 and drag over B's nested target. The branch check selects A from the entire child list, so it rejects B even though the pager is rendering it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack selection bypasses flowed pagination
- confidence: sure

## Stacking onto a child of a flow container can silently skip wrapper creation
- where: src/dnd/structuralDrop.ts:28 (dropStack), src/dnd/DragEngine/tree.ts:181 (wraps)
- scenario: Keep a container configured with the stack strategy but render it in CSS flow via hints.render. Enable stack-on-drop and drop an external panel onto a child. The planner identifies a new wrapper because the layout strategy is inactive in flow. dropStack and Store.stackNodes still consult stackIncludes, which can classify the flow container as an existing stack and move the external panel into it as an ordinary sibling. The planned group and its stackConfig never appear.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/wrap.ts
- size: function
- cause: planning and committing disagree about whether flow has an active stack
- confidence: sure

## Hand-set cell previews show moves of a locked pane that the drag engine refuses
- where: src/dnd/hand-preview.ts:91 (tryHandPreview)
- scenario: Set a ContainerHost preview that moves a grid pane with lock.move to another cell in the same parent. A live drop checks lock.move before applying the cell patch. The hand-set trial skips that check and uses patchPlacement directly, which allows cell edits, so it depicts a move that release could never perform.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: hand-set trials bypass drag preconditions along with accept policies
- confidence: sure

## One controlled callback can change the proposal delivered to the other
- where: src/dnd/controlledOrder.ts:100 (commitControlled)
- scenario: Transfer a pane between two controlled parents. The destination callback sorts the writable change.toOrder in place to compare which IDs it received. The source callback then receives that same mutated proposal and sees an order different from the trial's settled destination order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: two callbacks share mutable proposal data
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 9 findings, files read: 18 -->
