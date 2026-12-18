## A nested target on an inactive grid or strip page remains eligible for drops
- where: src/dnd/DragEngine/tree.ts:48 (branchShown)
- scenario: Register headless screen bounds for a container child on page 0 of an assigned pageStrategy(gridStrategy), then switch the pager to page 1. The registered bounds can still answer while the host is updating or while publication is throttled. A pointer over those bounds still hits the page-0 child, and release can move the source into it. The pager's shownChildren excludes that child, but branchShown returns true before consulting it because the inner grid does not arrange a stack. The same applies to the paged strip used in PagedGrid.stories.tsx.
- evidence: read
- severity: medium
- size: function
- cause: visibility hook gated on a stack arrangement
- confidence: sure

## The settled insertion seam can count a pane the drop itself hides
- where: src/dnd/DragEngine/landing.ts:85 (renderedSeam)
- scenario: Drop X before A in a destination whose land hook hides A and moves X after A, giving settled order [A, X, B]. The accepted trial renders [X, B]. Because the source changed slots, landingPreviewFor recomputes the seam, but renderedSeam reads the current published lifecycle of A and reports seam 1. In the trial's visible order X occupies seam 0. A strategy land hook can make both changes using the store in the transaction.
- evidence: read
- severity: medium
- size: function
- cause: settled order paired with pre-drop lifecycle state
- confidence: sure

## A hand-set preview can show a drop into a hidden container
- where: src/dnd/hand-preview.ts:60 (tryHandPreview)
- scenario: Keep a ContainerHost for a hidden destination and request an insert preview for a visible registered pane from another parent. The hand-set trial calls moveNode, which accepts hidden destinations, and returns a successful preview outcome. A real release fails siteFor's branch visibility check even with permissive admission. A preview described as the outcome of that release should return no drop outcome here.
- evidence: read
- severity: low
- size: function
- cause: hand-set trial omits destination visibility validation
- confidence: sure

## A hand-set cell request silently discards its insertion index
- where: src/dnd/hand-preview.ts:39 (hoverFor)
- scenario: A host supplies a grid cell and insertIndex 0 for a registered pane arriving from another parent. The request type accepts both and hoverFor carries both, but planDrop uses only the cell and the move appends to childOrder. The host request should express either a cell drop or a positional insert so callers cannot supply an index this path ignores.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/react/dnd/useDropPreview.ts
- size: design
- cause: independent fields for exclusive drop forms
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
