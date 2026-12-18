## Child measurement reads the DOM in the core insertion module

- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: The React drop resolver calls childElementsForContainer to collect a container's panes. The core module queries selectors, reads live DOM ancestry and attributes, and also exports a helper that measures elements. Those reads belong in a DOM adapter, with the midpoint computation continuing to take plain bounds.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting lives beside core insertion arithmetic
- confidence: sure

## Paint-order hit testing reads the DOM outside the adapter layer

- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: When overlapping registered targets tie at the same depth, DragController calls topmostAt. The module traverses DOM roots and invokes elementsFromPoint to resolve the tie. That browser query belongs in a DOM adapter, with the engine continuing to take the topmost callback.
- evidence: read
- severity: medium
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts, src/dnd/paint-stack.test.ts
- size: function
- cause: browser paint-stack lookup lives in a core file
- confidence: sure

## A registered target on an inactive stack page can claim the hover

- where: src/dnd/DragEngine/tree.ts:34 (dropBranchVisible)
- scenario: In a headless host using pageStrategy(stackStrategy) in assigned mode, register geometry for a container tab on each page. After switching pages, a tab on the old page can still have bounds during the update. The page filter makes stack.includes(child) false, which skips the visibility check and lets that target claim the hover even though its page withholds it. The same loop calls the page-scoped includes once per sibling when checking a tab on the current page. Each call rebuilds and filters the sibling list, making that hit test quadratic in the number of tabs. The check needs to distinguish panes outside the inner strategy from tabs it withholds and project the sibling list once.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: per-child stack membership test used as a visibility gate
- confidence: sure

## Drag acceptance skips the strategy supplied by a headless layout host

- where: src/dnd/DragEngine/tree.ts:64 (dropStrategyAt)
- scenario: Lay out a destination with runStrategyForContainer and a custom strategy whose canAccept refuses a second pane, then register its bounds with new DragEngine(store). The layout call records the strategy for that container, and focus visibility can find it. The drag lookup only asks an attached host or the optional engine lookup, so the drop can commit the second pane without calling the recorded strategy. The drag lookup can also use a different strategy when an engine lookup is provided for the same ID.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: strategy lookup omits the recorded headless layout
- confidence: sure

## Stack drops classify the same flow destination as both a new group and an existing stack

- where: src/dnd/DragEngine/tree.ts:181 (wraps)
- scenario: Keep a container's stack strategy ID while switching its rendering to CSS flow, then explicitly register a stack intent onto one of its children. The engine classifies that intent as a wrap, reserves a group ID and applies the wrap-only check on the onto-child's move lock. With that lock clear, dropStack and Store.stackNodes still recognize the old stack strategy and append the dragged pane to the flow container, creating no group. A locked onto-child can therefore block an append that would leave it in place, and the unlocked case applies different structural semantics from the plan.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/focus/strategy-visibility.ts, src/store/wrap.ts
- size: function
- cause: planning and application use different stack membership checks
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

<!-- done: 5 findings, files read: 18 -->
