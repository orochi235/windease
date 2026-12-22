## An insert that dissolves its destination asks admission about an empty list
- where: src/dnd/DragEngine/accept/check.ts:197 (itemsIn)
- scenario: Drag the last pane out of an auto-pruning stack into its auto-unsplitting parent, as in the destination-dissolution test. The trial promotes the arrival to the grandparent and removes the requested destination. Its original acceptance callbacks still run, but receive an empty list with no incoming pane, and accepts.max counts zero. A policy inspecting the incoming pane by sourceId can reject a valid drop, and a policy or strategy counting arrivals can accept a drop that exceeds its limit. The retained destination policy needs the prospective items it is being asked to admit. The redirected ancestor policy has the same problem when the hovered group dissolves.
- evidence: read
- severity: medium
- size: design
- cause: post-drop item lookup requires the original container to survive
- confidence: sure

## Registering stack bounds can discard the mounted stack's tear size
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: Mount a ContainerHost for a tear-enabled stack with a 400×300 layout viewport, and give a headless DragEngine a bounds-only registration for that stack, as the DropTarget API permits. If the stack is drawn at half scale and the registration returns only its screen bounds, the tear reader ignores the mounted body's layout size and reruns the stack at 200×150. The same tab tears at its mounted layout size if the bounds-only registration is removed. A target without a drawnPlacements answer should still use the mounted host's body before reconstructing it from screen geometry.
- evidence: read
- severity: medium
- size: line
- cause: registration presence suppresses mounted placement fallback
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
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

<!-- done: 2 findings, files read: 14 -->
