## A tear can commit with a float strategy the destination has already replaced
- where: src/dnd/DragEngine/accept/planned.ts:39 (plannedDrop)
- scenario: A stack tab is released on a floating ancestor. The host's content-point callback refreshes the ancestor's strategy to grid while tear geometry is being read. The version changes and the site is checked again, but the source and destination still have the same IDs and lifecycle machines. The old float plan survives and floatNode can write floating placement and state into the grid. The geometry read invalidated the tear and the plan should be refused.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: site revalidation omits the operation's tear strategy
- confidence: sure

## A rotated ancestor's one-axis overflow clip vanishes from drop hit-testing
- where: src/dnd/DragController.ts:241 (eachClip)
- scenario: A parent rotated 30 degrees clips local X with overflow-x: clip and leaves local Y visible. A wider drop target inside it extends beyond the parent's local right edge. The rotated branch emits neither clip, so dragging over the clipped portion can highlight the target and land the pane there. The hit should be refused outside the parent's visible strip.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: the clip representation can only intersect screen-aligned axes
- confidence: sure

## A nearby mirror can supply the tear size for a grip inside the original view
- where: src/dnd/DragController.ts:875 (preferSourceView)
- scenario: Two drop layers render the same stack at different widths. The actual source layer contains the grip several DOM levels down, while an embedded mirror shares a nearer ancestor with the grip. Both surface searches score the common ancestor only by its distance from the grip, so the mirror wins and the torn tab takes the mirror's body size. The layer that contains the grip should win over a layer beside it.
- evidence: read
- severity: low
- size: function
- cause: common ancestor rank ignores whether the surface contains the grip
- confidence: sure

## A saved collapse probe answers for a replacement pane that reused the dragged ID
- where: src/dnd/DragEngine/engine.ts:441 (acceptsDuringDrag)
- scenario: A layout host keeps the CollapseDrag it received for pane A, as in the saved-callback contract tested by DragEngine.collapse.test.ts. The host unregisters A and registers a visible replacement with the same ID. The original gesture is canceled, but its saved accepts callback now probes the replacement and can reopen a collapsed target for a drag that never carried that pane. The probe should refuse once its original source is gone.
- evidence: read
- severity: low
- size: line
- cause: detached probe checks the source ID without its lifecycle identity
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
