## A window already floating above a wrapped stack is treated as a tab tear
- where: src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)
- scenario: A desktop contains a group using `floatingStrategy(stackStrategy)` with inner `tear: 'float'`. Drag a child of the group with `placement.floating: true` over the desktop. The stack selection exists, so the drag becomes a tear even though the child is excluded from the wrapped stack. The engine drops the ordinary intent and uses tab tear positioning and sizing on an already-floating window.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stack membership is inferred from the parent's strategy without checking whether the wrapper forwards the source to its stack
- confidence: sure

## Desktop icons are classified as floating windows when they enter a tear-enabled stack
- where: src/dnd/DragEngine/tree.ts:123 (sourceFloatStrategy)
- scenario: Drag an icon from a desktop's icon grid into a tear-enabled stack. The desktop float hook has no `floats` predicate, so the engine classifies the icon as a floating arrival and uses the docking path. With either order controlled, the drop is rejected as an unsupported dock even though an ordinary cross-parent insert could be handed to the host. Without order control, docking can clear existing x/y placement on an icon that retained those coordinates for restore.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: line
- cause: the desktop float hook lacks the icon exclusion used by desktop layout
- confidence: sure

## A controlled transfer can report a destination the checked move would dissolve
- where: src/dnd/controlledOrder.ts:138 (commitControlled)
- scenario: Root R contains auto-unsplit T, whose sole child is auto-prune G. G has controlled child order and contains X. Drag X from G onto T. The checked move prunes G and dissolves T, promoting X into R. The source callback receives `toParentId: T` and `toOrder: [X]`, so a host applying that proposal keeps X in T. The callback needs to describe the final parent and order, or this transfer needs to be refused when the callback cannot express it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: the controlled proposal reconstructs the nominal destination order and keeps the original destination ID
- confidence: sure

## Core insertion-index module queries and measures DOM elements
- where: src/dnd/insertionIndex.ts:51 (childElementsForContainer), src/dnd/insertionIndex.ts:77 (childRectsForContainer)
- scenario: The core entry point exports both arithmetic insertion helpers and a child-rectangle helper implemented in this module. Calling the latter requires a DOM element and performs selector, ancestry and geometry reads from a core module. The repository's DOM boundary places those reads in an adapter.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: arithmetic and DOM harvesting share the core insertion module
- confidence: sure

## Paint-order hit testing reads the DOM outside a DOM adapter module
- where: src/dnd/paint-stack.ts:46 (topmostAt)
- scenario: The controller needs a paint-order tie-break for overlapping targets. Its helper in this core-named module reads document and shadow-root hit stacks and climbs element ancestry. Those browser reads belong in a DOM adapter under the repository's boundary.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: browser paint-stack inspection lives outside a DOM adapter
- confidence: sure

## A hand-set cursor-only insertion preview always appends its pane
- where: src/dnd/hand-preview.ts:45 (hoverFor)
- scenario: In the horizontal strip from the Hand-set preview story, omit `insertIndex` from the insertion preview and leave its cursor at x=0. The exported `LayoutPreview` contract allows an omitted index to mean insertion at the cursor. The conversion leaves the seam undefined, so the trial appends the pane after the last child instead of previewing it at the first seam.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/layout-types.ts
- size: design
- cause: the hand-preview planner treats a cursor-only request as a drop with no positional resolver
- confidence: sure

## A target can declare an insertion callback that its resolver makes unreachable
- where: src/dnd/DragEngine/types.ts:115 (DropTarget)
- scenario: A host supplies both a custom `getDropIntent` for selected regions and a `getInsertionIndex` for the rest. Both callbacks typecheck, but the index callback is unreachable even where the intent resolver returns undefined. The existing append behavior is intentional. The target type should express the mutually exclusive resolver forms so the host cannot supply a callback that will never run.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts, src/dnd/DragController.ts
- size: design
- cause: the type allows both resolver forms while execution selects one by presence
- confidence: sure

## A split into a stack registered under an alias skips docking cleanup
- where: src/dnd/DragEngine/tree.ts:98 (splitDockingFrom)
- scenario: Register `stackStrategy` under `'editor-tabs'` and set `drop.wrap: { strategyId: 'editor-tabs', config: { tear: 'float' } }` on a split target. Split-drop a previously torn-out window there. The new wrapper runs the tear-enabled stack, but the incoming window keeps its float placement and overwritten preferred size. An ordinary insertion into that same registered stack resolves the strategy and docks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split docking recognizes a literal strategy ID where ordinary docking recognizes the resolved stack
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
