## A typed async gesture commit can land its edit after the gesture cancels
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: Pass an async commit that awaits a save before applying a drop. TypeScript accepts it because the callback returns void in the interface. Release invokes the callback, rejects its promise return and ends as canceled, but the already-started callback resumes and can apply the drop outside the undo transaction. The callback type should reject this direct async use.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts, src/react/AffordanceHandle.tsx, src/react/RevealHandle.tsx, src/dnd/DragEngine/engine.ts
- size: design
- cause: void callback accepts promise-returning functions
- confidence: sure

## A cell-only move can show a preview without marking it as a preview
- where: src/layout-node-adapter.ts:552 (runStrategyWithOptions)
- scenario: A custom grid strategy reads preview.cell, places the dragged child at the new cell, and leaves the optional isPreview field unset. A cell move keeps child order and preserves the original cell in the input items, so inspectSameParent stays false and the adapter skips comparing the new geometry. The host treats the result as ordinary and may leave the source chrome visible alongside the drag ghost. Cell-driven geometry changes should qualify for the same inference as order-driven changes.
- evidence: read
- severity: medium
- size: line
- cause: baseline comparison gate omits cell previews
- confidence: sure

## Split preview sizes a floated source using the extent the commit will remove
- where: src/layout-node-adapter.ts:617 (runStrategyWithOptions)
- scenario: Float a pane with a prior preferred width of 90 px at 240 px, then preview an ordinary split beside a pane in a different container. The source still enters the inner layout with its floating preferred width, unlike the onto child whose docked hints are restored. Store.splitInto applies the source's float cleanup and restores its 90 px preferred width. A split whose panes size from their preferences can therefore draw the seam in a different place from where it lands.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/container-host/compute.ts
- size: function
- cause: float cleanup projected only for the onto child
- confidence: sure

## A hidden child's pin metadata keeps its old slot in a drop preview
- where: src/layout-node-adapter.ts:264 (projectDropChildren)
- scenario: Split a visible pane onto its visible sibling in a three-child root where the last child is hidden and pinned at index 2. The split leaves two root children, so the hidden pane's pin clamps to index 1 on commit. The preview passes its original placement with pinned equal to 2 to the strategy, even though its projected slot is 1. A strategy using hidden placement to position a pin marker sees the wrong slot.
- evidence: read
- severity: low
- size: function
- cause: pin rewrite only visits visible items
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 4 findings, files read: 13 -->
