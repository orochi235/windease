## Insertion-index core module also reads the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: The React drop target supplies its container element to collect children and rects → the core insertion-index module queries descendants, traverses DOM parents, and measures viewport bounds. Those reads belong in a DOM adapter, with the midpoint calculation accepting plain bounds.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/dnd/insertionIndex.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting and insertion arithmetic share a core module
- confidence: sure

## Paint-order tie resolution reads the DOM outside the adapter boundary
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: DragController encounters overlapping targets of equal depth → the paint-stack module walks DOM trees and calls elementsFromPoint. The browser hit-test belongs in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts
- size: function
- cause: browser hit-testing lives in a core-named module
- confidence: sure

## A nested target on an inactive page can win the hover
- where: src/dnd/DragEngine/tree.ts:34 (dropBranchVisible)
- scenario: A headless host registers a container in each tab of an assigned page strategy wrapping a stack and supplies overlapping bounds. The container on the other page still has lifecycle state visible. The page filter makes stack.includes(child) false, so the branch bypasses the shown-child check and can win by depth or registration order. Only the branch on the displayed page should be eligible.
- evidence: read
- severity: medium
- size: function
- cause: absence from the current page bypasses visibility checking
- confidence: sure

## A stack's filtered-out branch can still accept a drop
- where: src/dnd/DragEngine/tree.ts:35 (dropBranchVisible)
- scenario: A ContainerHost uses includeChild to exclude a nested container from a stack and the consumer keeps that nested target registered with headless bounds. The stack selection excludes the node, so dropBranchVisible returns true even though the host does not lay out that branch. A filtered-out branch should be ineligible.
- evidence: read
- severity: low
- size: function
- cause: a filtered child is treated as an unmanaged stack child
- confidence: sure

## The destination callback can change the source callback's controlled drop data
- where: src/dnd/controlledOrder.ts:101 (commitControlled)
- scenario: Both parents control order. The destination callback uses change.toOrder.splice to consume the order while updating its own model, which the mutable NodeId[] declaration permits. The source callback then receives that modified order and can remove or rehome the wrong child. Both callbacks should receive the settled destination order.
- evidence: read
- severity: low
- size: function
- cause: mutable change data shared between two callbacks
- confidence: sure

## An assigned-page stack rebuilds its full sibling list for every tab on pointermove
- where: src/dnd/DragEngine/tree.ts:38 (dropBranchVisible)
- scenario: An assigned-page stack has 200 visible tabs across several pages and its current tab contains the registered drop target. To decide if the target is shown, the branch check calls stack.includes for each tab. Each call rebuilds and filters the full sibling list for page selection, so one branch check scans roughly 40,000 siblings instead of filtering the list once.
- evidence: read
- severity: medium
- size: function
- cause: page-scoped membership predicate used as a per-child filter
- confidence: sure

## Stack-drop checks and commit disagree about flow containers
- where: src/dnd/DragEngine/tree.ts:181 (wraps)
- scenario: A headless caller registers a flow container with a stored stack strategy and a resolver returning a stack intent onto one of its children. wraps predicts a new wrapper because of render: 'flow', so a child with lock.move rejects the drop. The store's stackNodes uses stackIncludes without that flow exclusion and would simply add a child to the existing container, leaving the onto-child in place. With an unlocked onto-child the plan reserves a new wrapper ID but the committed tree has no such node.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: function
- cause: separate predicates for choosing whether a stack drop wraps
- confidence: sure

## A hand-set preview can request both a split and a cell
- where: src/dnd/hand-preview.ts:38 (hoverFor)
- scenario: A consumer spreads the current cell preview into a request for a split and sets split. HostPreview permits the object, but hoverFor silently discards the cell and any insertion index. The mutually exclusive drop forms should be represented as variants so the consumer must select one.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/dnd/hand-preview.ts
- size: design
- cause: preview type permits conflicting drop instructions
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

<!-- done: 8 findings, files read: 18 -->
