## The source-view lookup can throw before releasing the temporary target preference
- where: src/dnd/DragController.ts:828 (tryBegin)
- scenario: A host registers a source measurement reader whose containment predicate throws, for example while resolving a view that has just unmounted. The controller has already installed the source target preference, but has not entered the try/finally or installed its cleanup. The press throws and a later drag begun without a source element can keep using that old layer for tear geometry.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: source-view callbacks run outside the begin cleanup
- confidence: sure

## An explicit scroller clips a modal that has escaped it
- where: src/dnd/DragController.ts:207 (eachClip)
- scenario: A mounted drop target is inside a native modal dialog whose DOM ancestor is an overflow scroller supplied as `scrollEl`. Open the dialog so its target is drawn outside the scroller's viewport. The browser draws the target in the top layer and hit-tests it there. The controller still intersects its bounds with the old scroller's viewport because the explicit scroller branch runs even when `holdingAncestors` reports that the ancestor is above the top layer. The visible target cannot receive a drop there.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: line
- cause: explicit clipping ignores top-layer ancestry
- confidence: sure

## A stationary hover can retain the old preview after a landing input changes
- where: src/dnd/DragEngine/engine.ts:520 (takeSample)
- scenario: A container's attached strategy has a land hook that writes placement based on a live host measurement. The measurement changes while the pointer rests over the same append target. When a tracked measurement invalidates the trial and the new placement leaves the same seam and acceptance, the sample publishes nothing unless the hovered target's own geometry changes or an order-control registration changed. Engine subscribers see no preview update even though the new drop outcome has different placement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: ordinary samples do not compare the prospective outcome
- confidence: likely

## A tear can take the size of an unrelated floating window
- where: src/dnd/DragEngine/commit/tear.ts:65 (bodySize)
- scenario: A `floatingStrategy(stackStrategy)` source has a stacked tab strip tall enough to consume the stack's available height, plus a separate 320×180 floating child. Start a drag from one of the tabs and tear it to the enclosing floating destination. No tab has a positive body extent. The fallback walks all placements, including the floating child, and tears the tab at 320×180. It should fall back to the tab's own usable size when there is no drawn stack body.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: fallback accepts placements outside the stack arrangement
- confidence: sure

## A tilted one-axis clip leaves invisible space eligible for drops
- where: src/dnd/DragController.ts:242 (eachClip)
- scenario: A pane extends out of a container with `overflow-x: clip; overflow-y: visible` rotated 30 degrees. Point at a part of the pane that the browser clips past the local horizontal edge. The hit-test drops the horizontal clip entirely because the transform mixes axes and there is no vertical clip. A target behind the invisible part can lose the drop to the clipped pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: axis-aligned clip records cannot represent an oblique one-axis boundary
- confidence: sure

## A cross-container trial can lose the source's measurement while its old parent survives
- where: src/dnd/DragEngine/accept/check.ts:59 (measuredBefore)
- scenario: A headless host supplies `naturalSizeOf(parent, id)` from its panel measurement table only while `store.truth.getParent(id)?.id === parent`. Drag a content-sized 160px panel out of a two-panel strip into a container whose policy refuses items wider than 100px. Before the move the source measurement is 160px. After the simulated move, admission still reads the measurement at the old parent, but the held value is used only if that parent disappeared. The policy sees no measurement and can accept a panel it would otherwise refuse.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts
- size: function
- cause: holding a measurement tests parent existence instead of the child's departure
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
<!-- done: 6 findings, files read: 15 -->
