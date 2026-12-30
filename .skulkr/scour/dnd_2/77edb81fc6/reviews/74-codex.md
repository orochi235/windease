## A redirected controlled drop can report an index that disagrees with its final destination order
- where: src/dnd/controlledOrder.ts:135 (prepareControlled)
- scenario: A pane leaves a host-controlled source, and the requested container's land hook redirects it to a third container with a store-backed order callback. The bare trial puts it last there, and the store-backed callback puts it first. The source owner receives the updated toOrder with the pane first, but insertIndex still names its last slot from the bare trial. A redirected drop should report the moved pane's actual slot in the order passed to that owner.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: refreshed order paired with a captured index
- confidence: sure

## The source owner can receive a stale source order after the destination owner writes
- where: src/dnd/controlledOrder.ts:176 (prepareControlled)
- scenario: Move a pane out of a host-controlled list whose remaining children are A and B. The store-backed destination callback moves the pane and uses setChildOrder on the source to put B before A. The drop permits writes to both participating orders. After admission, the source callback still receives [A, B] from the bare trial. Re-rendering from that order can undo the accepted [B, A] arrangement.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: source order captured before the store-backed move
- confidence: sure

## A hand-set preview keeps trial changes from a drop redirected into a hidden container
- where: src/dnd/hand-preview.ts:108 (tryHandPreview)
- scenario: A visible destination's land hook reorders two of its existing panes, then moves the arriving pane into an unlocked, hidden parking container. The store permits the imperative redirect. Pointer release refuses it when admitsRedirect checks visibility and rolls back the reorder. A hand-set preview on the visible destination checks only the original destination and accepts the entire trial, so it shows the incumbent panes changing places for a drop that visibility refuses.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: visibility checked only before the trial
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
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 3 findings, files read: 19 -->
