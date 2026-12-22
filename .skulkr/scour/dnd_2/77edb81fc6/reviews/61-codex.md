## A desktop window minimized to an icon skips float cleanup when docked as a tab
- where: src/dnd/DragEngine/tree.ts:166 (sourceFloatStrategy)
- scenario: Tear a tab out into a desktop with a grid icon layer and `minimize: 'icon'`, minimize the floated window, then drag its icon onto a different stack with `tear: 'float'`. Minimizing changes what the desktop's `floats` query answers while preserving the window's float position and size record. The drop takes the ordinary insertion path, so the former window keeps its old desktop coordinates and its temporary floating preferred size instead of having them cleaned up and its prior preferred size restored.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts if the existing float ownership predicate needs to be exposed
- size: function
- cause: current layout classification substitutes for ownership of float metadata
- confidence: sure

## A controlled proposal names the original target when a land hook redirects the arrival
- where: src/dnd/controlledOrder.ts:95 (commitControlled)
- scenario: Drag X from a controlled source into B, whose attached custom `land` hook routes arrivals to a sibling overflow container C with `store.moveNode`. The trial ends with X in C and absent from both the source and B. The source callback gets the shortened source order, `toParentId: B` and B's order without X. The controlled handoff rolls back the trial, so the host has no proposal for C to reproduce the accepted move. The actual final membership and order are already available in the trial reader.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: controlled handoff assumes the planned destination survived as the final parent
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

<!-- done: 2 findings, files read: 18 -->
