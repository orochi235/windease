## Admission filters a new wrapper by its generated ID and loses the incumbent's visible slot
- where: src/dnd/DragEngine/accept/check.ts:591 (itemsIn)
- scenario: Mount a destination whose includeChild allows a known pane by ID, then drag another pane onto that pane to split it. The layout preview keeps the new split wrapper visible by applying the filter to the pane whose slot it takes. Admission applies the same filter to the generated wrapper ID and omits it from the items. An acceptPolicy that requires the split to leave one visible child consequently rejects the split.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: admission and preview filter different records for a replacement slot
- confidence: sure

## A tear can run the former destination strategy after measuring the drop
- where: src/dnd/DragEngine/accept/planned.ts:39 (plannedDrop)
- scenario: Use the desktop tear fixture from src/dnd/DragEngine.tear.test.ts:583, but have the third contentPoint read switch the target from desktop to strip instead of hiding it. planDrop resolved the desktop strategy before the callback. The reread accepts the same target ID and lifecycle, so floatNode uses the desktop hook and can leave x/y placement on a tab dropped into a strip. The old floating offer should be refused when the destination stops floating.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: tear revalidation compares node identity without rechecking tear eligibility
- confidence: sure

## A tear's cached source layer can start measuring another mounted view
- where: src/dnd/DragController.ts:911 (preferSourceView)
- scenario: Two mounted views show the same stack at different sizes. A tab drag starts in the first view and its tear sizing reads the merged registration there. Then a layer registered with an element getter retargets from that view to the second while still connected, without calling registration.update. The cached merge still includes that layer and its present check succeeds against the second view. Tear sizing can now use the second view's larger body instead of the initiating view's body.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source layer selection is cached by registration revision despite live element getters
- confidence: sure

## Updating a target from an attribute callback can leave a drop highlight behind
- where: src/dnd/DragController.ts:998 (reflectHover)
- scenario: While a drag remains over the same logical target, update its registration so its element getter changes from A to B. A custom element's callback for removing data-drop-target from A synchronously updates the same registration to point at C. The nested reflection stamps C, then the outer reflection resumes with the same engine state and stamps B, replacing its cleanup reference. If the drag is canceled before another frame, cleanup clears B and leaves C highlighted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stamp reentrancy guard tracks drag state but misses target registration changes
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 4 findings, files read: 15 -->
