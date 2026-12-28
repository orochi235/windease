## A preview can make a visible nested drop target disappear from hit testing
- where: src/dnd/DragEngine/targets.ts:217 (hitTargetAt)
- scenario: In a clipped strip, a nested container near the edge is visible under the cursor in the undisplaced layout. An insertion preview pushes it completely beyond the clip. The DOM adapter now returns null from bounds(), although frame() and the remapped point still describe the displaced container. The hit test skips it before under() can account for the ancestor clip. The same target works if the preview pushes it only partway beyond the clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipped bounds required before preview compensation
- confidence: sure

## A remapped hit can claim a pointer outside the container's clip
- where: src/dnd/DragEngine/targets.ts:176 (under)
- scenario: A scrollable strip clips the leading edge of a nested target. A preview moves that target inward, and the user moves the pointer just outside the strip over the formerly clipped part of the target. The mapped point is inside the now-visible target bounds, so under() reports a hit without checking the ancestor at the pointer's undisplaced position. A release can go into that target from outside its visible region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mapped bounds hit bypasses baseline clipping
- confidence: likely

## Returning from outside suppresses a repeated paint-order or split-handoff trace
- where: src/dnd/DragEngine/targets.ts:227 (hitTargetAt)
- scenario: With DnD traces enabled, hover overlapping targets so a paint-order winner or ceded split is logged, move into empty space, and move back to the same point during the same drag. The no-hit return leaves both traceChanges callbacks holding the old decision. Returning produces no trace for the decision that took effect again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no-hit return skips trace reset
- confidence: sure

## A wrap can be refused by a child-count cap without adding a child
- where: src/dnd/acceptsConfig.ts:57 (acceptsConfigAdmits)
- scenario: Set accepts.max to 1 on a destination that already holds two visible panes, then drag an outside pane onto one of them to form a stack. The trial leaves two children because the new stack replaces the onto-pane. The cap rejects the drop because the source came from another parent, even though the repository decision applies the cap to stack and split drops only where they add a child.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/site.ts
- size: function
- cause: capacity exemption uses source parent instead of count growth
- confidence: sure

## A landing hook can change which kinds the drag filter admits
- where: src/dnd/acceptsConfig.ts:46 (acceptsConfigAdmits)
- scenario: A destination accepts kind panel and its mounted strategy's land hook retags arrivals as tool using Store.setKind. A panel rejected by this filter would have satisfied the configured input kind. In reverse, a tool retagged as panel can pass the filter. Both hover and release ask the filter after the hook runs in the trial.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/site.ts
- size: function
- cause: incoming kind read from the post-drop tree
- confidence: sure

## A store-controlled reorder can report the wrong landing seam
- where: src/dnd/DragEngine/landing.ts:35 (landingPreviewFor)
- scenario: A headless host registers a storeOrderCommit that keeps its unpinned children sorted by name. Drag the first child to the end of its own container. The trial runs the callback and puts the child back first, but the same-parent fast path publishes the end seam without consulting that trial. A host drawing the insertion indicator from DragState points to a slot the drop never takes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fast path assumes no host order rewrite
- confidence: sure

## Auto-scroll can follow the opposite edge of a displaced target
- where: src/dnd/DragEngine/targets.ts:330 (scrollStepFor)
- scenario: A preview moves a nested scrollable container down by one body height. The engine still hits it at its undisplaced position and maps the cursor near the original bottom edge to the drawn bottom edge for the drop resolver. Auto-scroll compares the raw cursor with the displaced scroller bounds, sees a point above the top, and scrolls up when the gesture is aimed down.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: hit test and edge ramp use different point frames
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

<!-- done: 7 findings, files read: 18 -->
