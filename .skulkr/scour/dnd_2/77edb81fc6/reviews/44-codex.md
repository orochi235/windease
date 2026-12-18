## DOM hit testing lives in a core module
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: The drag controller breaks a depth tie between overlapping targets → the helper walks browser elements and invokes elementsFromPoint in a core file. This measurement belongs in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts
- size: design
- cause: DOM adapter placed in core
- confidence: sure

## Insertion index helpers mix core arithmetic with DOM measurement
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: A host measures children for insert hit testing → the same core module as insertionIndexByMidpoint queries DOM descendants, traverses their parents and reads their attributes and bounding boxes. These reads belong in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/index.ts
- size: design
- cause: DOM harvesting co-located with core arithmetic
- confidence: sure

## Assigned pagers wrapping a stack scan the tab list once per tab during hit testing
- where: src/dnd/DragEngine/tree.ts:38 (dropBranchVisible)
- scenario: Drag over a registered target inside the active tab of an assigned pageStrategy(stackStrategy) container with many tabs → filtering eligible tabs calls stack.includes for every tab, and each call rebuilds and filters the entire sibling list. One target hit test does quadratic work on every sampled move. The selection already exposes members(children), which can evaluate page membership once for the list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-tab selection rebuilds all sibling inputs
- confidence: sure

## A hand-set split preview can assign both new containers the same free ID
- where: src/dnd/hand-preview.ts:85 (tryHandPreview)
- scenario: Call ContainerHost.setPreview with split.wrapperId set to the free ID stack-1, onto a container configured to wrap the incoming pane in a stack, with no stack-N nodes present → the outer split uses stack-1 and the automatic source-wrapper maker also picks stack-1. splitInto rejects the duplicate and the preview disappears. The explicit outer ID should be reserved when choosing the automatic inner ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: automatic wrapper ID allocation ignores explicit reservation
- confidence: sure

## An off-page tab's registered drop target can steal a hover from the current page
- where: src/dnd/DragEngine/tree.ts:35 (dropBranchVisible)
- scenario: A headless host keeps its tab containers registered with cached bounds while an assigned pager wrapping a stack switches from page 0 to page 1. A lifecycle-visible tab on page 0 fails stack.includes, so the branch check skips the selection entirely and its target can still win. It should exclude page-withheld tabs while still allowing a floating child of a stack wrapper to receive drops.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: off-page exclusion treated as exemption from stack visibility
- confidence: sure

## Headless stack drops can ignore the supplied strategy for a built-in ID
- where: src/dnd/DragEngine/tree.ts:182 (wraps)
- scenario: A headless engine supplies a stack strategy under the ID 'strip' through getStrategy and registers a target resolving a stack intent onto an existing tab. Drop visibility consults the supplied strategy, but wraps sees the fallback strip, skips noting the supplied strategy, and plans a new stack around the tab. The drop should join the existing stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback strategy masks the engine's strategy lookup
- confidence: sure

## One controlled drop callback can change the other callback's proposal
- where: src/dnd/controlledOrder.ts:101 (commitControlled)
- scenario: Both parents control order on a cross-parent drop. The destination callback sorts the mutable change.toOrder array in place for its own display. The source callback then receives the sorted array as the settled destination order and can reconcile against the wrong slots. Each callback should receive the original proposal independently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable change object shared between callbacks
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

<!-- done: 7 findings, files read: 18 -->
