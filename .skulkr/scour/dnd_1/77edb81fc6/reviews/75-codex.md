## A custom split ID colliding with the source wrapper is reused even when a fresh ID is available
- where: src/dnd/DragEngine/engine.ts:121 (readWrapperId)
- scenario: Configure a split destination with drop.wrap and provide independent makeSplitId and makeStackId counters that both start at group-1. The first split asks for one ID from each. planDrop sees the collision and asks for a replacement split ID, but readWrapperId returns the same cached group-1 because the factory is custom. Both new nodes are assigned group-1, so a valid split is refused. Calling makeSplitId again would provide group-2.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: line
- cause: reserved ID exclusion disabled for custom factories
- confidence: sure

## Tear fallback sizing skips usable bodies after the first placement
- where: src/dnd/DragEngine/commit/tear.ts:62 (bodySize)
- scenario: A tab withheld by a stack is torn out. The stack's drawing strategy reports a zero-area first placement and a later 300×200 body, as a wrapper can when it draws other panes alongside a stack. The torn tab has no placement. bodySize checks only the first map value and falls through to natural size or no size, even though a usable tab-sized body is available. It should use the first positive-area body.
- evidence: read
- severity: low
- size: function
- cause: fallback examines only the first map entry
- confidence: sure

## A padded drop target measures one origin for tear coordinates and another for its extent
- where: src/dnd/DragController.ts:631 (registerDropTarget)
- scenario: Register a drop element whose floating layout occupies its CSS content box and give the element 16px padding. At the left edge of that content box, contentPoint reports x=16 because elementFrame subtracts the border but leaves the padding. layoutExtent excludes the padding. An unsnapped tear therefore lands 16px into the content instead of at its left edge, and right-edge snapping can engage early.
- evidence: read
- severity: medium
- size: function
- cause: padding-box coordinates paired with content-box extent
- confidence: sure

## A rotated SVG target derives float bounds from the screen-aligned bounding box
- where: src/dnd/DragController.ts:631 (registerDropTarget)
- scenario: Register a 300×200 SVG with a matching viewBox as a floating destination, under a 90-degree CSS rotation. The pointer maps through the SVG transform to viewBox coordinates. layoutExtent declines to supply a size, and the engine divides the screen bounding box by scale, which cannot undo the axis swap. The float strategy receives the wrong extents for clamping or snapping a torn tab.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: axis-aligned extent fallback used for transformed SVG
- confidence: sure

## A tear into a preview-displaced target uses the unadjusted pointer
- where: src/dnd/DragEngine/commit/tear.ts:26 (tearInputAt)
- scenario: An ancestor's childPoints callback maps the pointer to a registered floating target that a live preview has shifted. Hit-testing uses the mapped point and chooses that target. The tear candidate carries the raw screen point instead. tearInputAt converts that raw point against the target's displaced frame, so a 40px horizontal displacement produces a 40px error in the free float position before scale conversion or snapping. The tear should use the same mapped point as the hit.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/targets.ts
- size: line
- cause: raw screen point passed through the tear branch
- confidence: sure

## A redirected landing checks capacity without the destination's actual starting count
- where: src/dnd/DragEngine/accept/check.ts:148 (heldBefore)
- scenario: A destination's land hook redirects the dragged pane into a tool strip and moves one existing tool out, leaving two visible children where there were already two. The strip was already over its accepts.max of 1. The regular capacity rule allows a drop that leaves the count unchanged, but rowsBefore only records the hovered and planned targets, and the strip is neither. The redirect is judged as if the strip had started empty and is refused. In the other direction, a redirect to the vacated parent gets Infinity and can increase that parent's count above its cap if the hook brings another pane with it.
- evidence: read
- severity: medium
- size: function
- cause: redirected admission substitutes zero or infinity for its pre-drop count
- confidence: sure

## A torn tab takes its size from the other mounted view of its stack
- where: src/dnd/DragEngine/commit/tear.ts:97 (tearSizeReader)
- scenario: Mount two views of the same tear-enabled stack, with body sizes of 300×200 and 600×400. Register the smaller view last, then drag a tab by a grip in the larger view. The controller uses the initiating view for natural measurements, but tearSizeReader reads drawnPlacements from the merged drop registration, so it uses the smaller view's body. With no explicit tearSize the floated tab should preserve the extent it was dragged from.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: tear body measurement uses target layer precedence instead of source-view identity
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

<!-- done: 7 findings, files read: 15 -->
