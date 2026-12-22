## An ancestor's resolver can overwrite an inner target's retained intent
- where: src/dnd/DragEngine/targets.ts:176 (hitTargetAt)
- scenario: A ceding inner target and a split-capable ancestor reuse an insert-intent object in a shared resolver, updating its index for each target. The inner target returns index 0 and the ancestor updates the object to index 2 and returns it. The ancestor offers no split, so the inner target should keep index 0. Its saved intent still aliases the object, so candidateFor copies index 2 after the overwrite and the inner target inserts at the wrong seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolver result copied after another resolver runs
- confidence: sure

## A drop that dissolves its destination keeps advertising an insertion seam there
- where: src/dnd/DragEngine/landing.ts:36 (landingPreviewFor)
- scenario: Use the uncontrolled case in src/dnd/DragEngine.structural-safety.test.ts, where the dragged pane is the only child of an auto-pruning group inside an auto-unsplitting destination. Hover the destination at seam 0. The accepted trial prunes the group and replaces the destination in its parent with the dragged pane. The hover still reports an insertion seam inside the destination because the trial has no child order for it. A seam indicator should describe the surviving slot or be absent when the hovered container dissolves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original seam retained when the trial removes its container
- confidence: sure

## An inner tear-enabled stack can clear floating metadata for a pane it never receives
- where: src/dnd/DragEngine/tree.ts:119 (dockingFromFor)
- scenario: Drag a plain floating window from one desktop into a container running desktopStrategy(stackStrategy), with tear: 'float' on the inner stack. The destination desktop forwards icons to its stack. An ordinary window with no icon or minimized flag stays in the destination's floating layer even after the dock patch. The engine nevertheless plans a dock, clears its window coordinates and restores its pre-float size as if it became a tab. It should treat a window the inner stack never receives as an ordinary transfer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inner stack detection without checking arrival eligibility
- confidence: sure

## A custom split ID can collide with the default source-wrapper ID
- where: src/dnd/DragEngine/types.ts:170 (DragEngineOptions.makeSplitId)
- scenario: Configure drop.wrap and provide makeSplitId returning the currently unused ID stack-1 for the first split, with makeStackId omitted. Planning reserves stack-1 for the split strip, then the default stack allocator sees no such node in the store and returns stack-1 for the source wrapper too. The trial refuses the split because both wrappers have the same ID. The documented default allocator should skip the split ID already reserved for this plan, as the hand-preview allocator does.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: the default allocator checks store IDs but misses pending wrapper IDs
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

<!-- done: 4 findings, files read: 18 -->
