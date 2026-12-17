## Structural admission drops the measurement the layout preview gives the replacement
- where: src/dnd/DragEngine/accept/prospective.ts:174 (projectedWrapItems)
- scenario: Split onto a content-sized pane in a non-floating parent whose custom admission hook requires a known width for each item. The wrapper stands in for the pane and carries its content-sizing hint, but the admission item has no natural width. The preview in projectDropChildren uses the existing pane's measured width for that same wrapper, so admission can refuse a split that its layout preview could size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper projection omits the onto-pane measurement
- confidence: sure

## Redirected drop admission discards a true verdict from the registered target
- where: src/dnd/DragEngine/accept/check.ts:259 (checkTargetPolicy)
- scenario: A host registers a surface with an acceptPolicy returning true and resolves a structural intent onto a pane inside an unregistered nested container. The surface's false verdict can veto the drop, but its true verdict is discarded and the nested strategy can refuse. The registered target's documented canAccept override stops working when its resolver points into a nested container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redirected verdict is used only as a veto
- confidence: likely

## A floating wrapper is tested with state that still belongs to the old pane
- where: src/dnd/DragEngine/accept/check.ts:273 (checkTargetPolicy)
- scenario: Use the indexed floating strategy pattern in DragEngine.intent.test.ts, where placement.slot names a key in container state, and make canAccept check that the proposed replacement slot has a position in context.state. The admission items name the new wrapper's slot, but context.state still maps the outgoing pane's slot. Admission refuses a wrapper that the actual replacement would give a position.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/tear.ts
- size: design
- cause: float wrapper projection carries placement without the corresponding state
- confidence: sure

## Drop bounds extend outside the pointer's viewport
- where: src/dnd/DragController.ts:128 (targetBounds)
- scenario: Drag with pointer capture across the bottom edge of a browser viewport while a tall drop element extends beyond it. Its bounding rect includes off-screen content, and the geometry skips the document element without clipping to the viewport. A release over that invisible portion can still arm and commit a drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit bounds omit the viewport clip
- confidence: sure

## Collapse policies see the source's old placement during drop admission
- where: src/dnd/DragEngine/accept/prospective.ts:70 (prospectiveItems)
- scenario: A custom grid admission hook consults a drawer's collapse extent, and the collapse policy uses getNode(sourceId) to check whether a particular incoming cell is occupied. During a cell drop, the policy sees the source's new parent but its old cell, even though the list passed to canAccept contains the new cell. The two inputs describe different layouts, so an accepted drop can produce a layout that the same hook would refuse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected records are built before the arrival placement is applied
- confidence: sure

## Mandatory scroll snap can leave the edge-scroll frame loop running in place
- where: src/dnd/DragController.ts:222 (scrollAxis)
- scenario: A registered horizontal scroller uses mandatory scroll snap and has trailing space beyond its last snap position. At that position, hold a drag near the right edge. The browser can keep snapping requests back to the last snap point while scrollLeft remains below scrollWidth minus clientWidth. The controller keeps reporting travel, accumulating an offset and requesting another frame even though scrolling cannot advance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical overflow is treated as proof of further scroll travel
- confidence: likely

## An unrelated target registration cancels a valid synchronous release
- where: src/dnd/DragEngine/engine.ts:454 (drop)
- scenario: With the default scheduler, call drop(point) with the pointer newly over a valid target. A subscriber reacting to that hover registers a second target outside the pointer. The registration resamples immediately at the same coordinates and keeps the same accepted offer, but sample receives a new point object. The release rejects because lastSample no longer has the original point's identity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release tracks point object identity across equivalent resamples
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 7 findings, files read: 8 -->
