## Controlled insert proposals omit a cell assigned by the destination's land hook
- where: src/dnd/controlledOrder.ts:89 (commitControlled)
- scenario: Move a pane by insertion seam into a controlled grid whose land hook assigns the arrival to cell { col: 1, row: 0 }. The admission trial sees that cell, but the callback receives only the order because cell is gated on the gesture being a cell drop. A host applying the proposal cannot reproduce the accepted placement from the callback payload.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: settled placement filtered by gesture kind
- confidence: sure

## A hand-set cell preview silently drops the requested insertion index
- where: src/dnd/hand-preview.ts:39 (hoverFor)
- scenario: Ask a host to preview a registered pane arriving from another parent with insertIndex 0 and cell { col: 1, row: 0 }. HostPreview accepts both fields and documents that a split overrides the index. hoverFor records both, but planDrop chooses a cell plan and applyDrop appends the child. The preview therefore uses the appended order, which can also change occupancy precedence when cells collide.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/dnd/DragEngine/commit/plan.ts, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: preview type permits an index the cell plan discards
- confidence: sure

## Closed branches under non-stack strategies can still claim a drop
- where: src/dnd/DragEngine/tree.ts:49 (branchShown)
- scenario: A headless host registers bounds for two child containers under a strip, then zooms the strip to the first child. The other child's registration still returns its last positive bounds until the next draw. Its lifecycle remains visible, so it can claim a drop before that draw even though the strip's shownChildren already excludes it. The equivalent update in a stack is checked against the current strategy.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: branch visibility bypasses strategies without a stack arrangement
- confidence: sure

## Splitting in a flow container can leave a floating pane's metadata on its new tab
- where: src/dnd/DragEngine/tree.ts:185 (splitDockingFrom)
- scenario: Split-drop a floating pane onto a child of a flow container whose drop.wrap requests a stack with tear: 'float'. The synthetic node used to recognize the future stack retains the flow container's hints.render, so arrangementOf refuses to recognize it as a stack. The actual source wrapper is created without that render hint. The pane moves into it as a tab without the explicit docking step that would restore its pre-float sizing and clear float placement metadata.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: prospective wrapper inherits the destination's flow hint
- confidence: likely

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
