## Drops can target a container on a page that is no longer shown
- where: src/dnd/DragEngine/tree.ts:42 (branchShown)
- scenario: A headless host uses pageStrategy(stripStrategy) with two assigned pages and registers a nested container's fixed bounds on page 0. It changes the parent to page 1 while that registration still exists. The nested node stays lifecycle-visible, and branchShown returns true before asking the pager about visibility because its inner arrangement is a strip. The engine can still hover and accept a drop into the page 0 container. The destination should be excluded just as it is when the pager wraps a stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: visibility gated on stack arrangement
- confidence: sure

## A hand-set cell preview shows a drop into a locked grid
- where: src/dnd/hand-preview.ts:81 (tryHandPreview)
- scenario: Set lock.accept on a grid, then call ContainerHost.setPreview with a child already in that grid and a different concrete cell. The hand-set trial patches the cell and shows the child moving there. The same drop through DragEngine is refused by siteFor before placement is patched. The same discrepancy occurs with the grid's lock.dragOut. The hand-set path should honor these locks just as it honors the child's lock.move.
- evidence: read
- severity: medium
- fix: src/dnd/hand-preview.ts
- size: function
- cause: local cell placement bypasses move permission checks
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
