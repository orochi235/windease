## Insertion helpers read browser geometry from a core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: A host uses the insertion module for midpoint calculations. The same core module traverses DOM containers with querySelectorAll, closest and getAttribute and measures children with getBoundingClientRect; the browser adapter should supply those measurements to the core calculation.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM harvesting shares the core insertion module
- confidence: sure

## Paint-stack hit testing reads the DOM outside an adapter
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: The drag controller settles a tie between two overlapping targets by calling this helper, which traverses DOM roots and calls elementsFromPoint. Under the core boundary that browser hit test belongs in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: browser hit testing sits in a core file
- confidence: sure

## A floating child of a composite stack is treated as a torn tab
- where: src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)
- scenario: Put a tiled tab and a free-floating pane in floatingStrategy(stackStrategy), set inner.tear to 'float', and put that group inside a desktop. Drag the free-floating pane onto the desktop. The helper sees the inner stack's tear setting and classifies the pane as a tab tear. The tear can replace the floating pane's size with the stack tear size and pass an accepts: 'tear' filter intended for actual tabs. The effective stack's includes check already distinguishes the two children.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: line
- cause: tear detection checks the stack options without checking tab membership
- confidence: sure

## A tear-enabled split wrapper loses docking when its stack strategy uses an alias
- where: src/dnd/DragEngine/tree.ts:98 (splitDockingFrom)
- scenario: Register stackStrategy under 'tabs', configure drop.wrap with strategyId 'tabs' and config { tear: 'float' }, and split-drop a previously torn pane from a desktop. The wrapper is created with the registered stack strategy, but docking runs only for a literal 'stack' ID. The inserted tab keeps its desktop placement and the preferred size and size record written during its tear. An equivalent wrapper registered as 'stack' restores the old size and clears the floating metadata.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: split docking uses the registry key as a strategy identity
- confidence: sure

## A hand-set split preview can follow its onto-child out of the previewed branch
- where: src/dnd/hand-preview.ts:73 (tryHandPreview)
- scenario: Set a split preview on container A with source S and onto-child B, then move B to a sibling container while the same preview remains set. On the next layout, planDrop takes B's current parent and the trial splits it there. A still qualifies as the hovered preview host, so if S is a child of A, A shows S leaving for a split outside its branch. The equivalent pointer drop is refused by siteFor once B leaves A's branch.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: hand previews skip structural target validation along with acceptance policies
- confidence: sure

## Controlled order callbacks can disagree with the order that passed admission
- where: src/dnd/controlledOrder.ts:125 (commitControlled)
- scenario: Use a custom strategy with a land hook that puts a new arrival in an order derived from its metadata using the store supplied to land, and register an onChildOrderChange callback on that container. Drop a pane at the end whose metadata puts it first. The store trial runs land, so the accept policy and live preview see the pane first. The callback recomputes the order from the original seam and pin/departure data and reports it last. Applying the callback's proposed order yields a different result from the order the gesture admitted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: controlled commit reconstructs the order after a trial already captured it
- confidence: sure

## The documented controlled-drop replay can reorder siblings differently
- where: src/dnd/controlledOrder.ts:141 (commitControlled)
- scenario: The destination order is [group, a, b], b is pinned at 2, and the moving pane x is the only child of auto-pruning group. Ask for seam 2, before b. The callback reports the final order [a, x, b], as in the pruning regression setup. Replaying with store.moveNode(x, destination, toOrder.indexOf(x)), as the README shows, inserts at 1 before group prunes. Removing group and retaining b at slot 2 then yields [x, a, b]. The callback supplies a post-prune index where the documented replay needs the original insertion index.
- evidence: read
- severity: medium
- fix: README.md, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: callback exposes the settled index without the pre-departure insertion request
- confidence: sure

## Docking looks up the floating parent through the wrong registry
- where: src/dnd/DragEngine/tree.ts:119 (sourceFloatStrategy)
- scenario: Mount a source container whose host resolves its strategy ID to floatingStrategy(stackStrategy), while the engine resolves that same ID to plain stackStrategy. This registry arrangement is already exercised for tear selection. Move a child that the mounted source strategy floated into a tear-enabled stack. The engine sees no float hook on the source and inserts the pane without docking it, leaving its floating placement and tear size record on arrival. The source host's registry is already used by dropStackSelection to identify the effective stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: line
- cause: floating source detection ignores the source host's strategy registry
- confidence: sure

## Hand-set preview inputs accept incoming item data that the host discards
- where: src/dnd/hand-preview.ts:66 (tryHandPreview)
- scenario: Use ContainerHost.setPreview with a registered pane from another container and supply insertItem with a preferred size for the incoming preview. LayoutPreview advertises insertItem as the incoming child's layout data and the preview tests already pass insertItem. The hand-set host path only uses the pane's stored fields, so changing insertItem cannot change the preview. A host request for a store-backed drop should omit this field from its type if the trial's item data is authoritative.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/container-host/host.ts, src/react/useContainerLayout.ts
- size: design
- cause: one preview type serves both store-backed requests and raw strategy input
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
