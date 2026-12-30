## A turned ancestor can stop clipping its descendants for drop hit tests
- where: src/dnd/DragController.ts:241 (eachClip)
- scenario: Put a wide registered child inside a container with `overflow-x: clip; overflow-y: visible` and rotate the container 30 degrees. The clip constrains local x, but the matrix has a nonzero c and there is no vertical clip, so the function emits neither constraint. A pointer well beyond the turned clip edge can land on the invisible part of the child's box. The clip should still constrain the hit in the ancestor's local coordinates.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: oblique single-axis clips discarded
- confidence: sure

## Tear geometry callbacks can invalidate the drop site before it writes
- where: src/dnd/DragEngine/accept/planned.ts:28 (plannedDrop)
- scenario: A headless floating target supplies a `contentPoint` callback. During release planning it synchronizes the host by hiding the floating container in the store, then returns the local point. The site was checked before that callback and the tear plan returns without rechecking it. The release guard tests registration presence and source identity, and `floatNode` checks capabilities and locks, so the tab can commit into the now-hidden container. Recheck the site after reading tear geometry, as wrapper planning already does after naming a group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pre-geometry site reused
- confidence: sure

## A registered scroll wrapper clips a modal that escapes it
- where: src/dnd/DragController.ts:203 (eachClip)
- scenario: Mount a drop target inside a native modal dialog declared in a small overflow-auto wrapper, and supply that wrapper as the target's `scrollEl`. When the dialog opens in the top layer, it is visible outside the wrapper. The ancestor walker marks the wrapper as above the top layer boundary with `holds: false`, but the explicit scroll-wrapper branch clips it before checking that boundary. Drops on the exposed portion of the dialog are missed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit clip bypasses top-layer boundary
- confidence: sure

## A nested SVG tear uses rotated screen dimensions as its layout extent
- where: src/dnd/DragController.ts:686 (registerDropTarget)
- scenario: Register a nested SVG viewport with a rectangular 200 by 100 user-space extent and turn it a quarter turn. When a tab tears into it, `contentPoint` inverts the SVG matrix, but `layoutExtent` returns null for the nested viewport. The tear then divides the 100 by 200 screen bounding box by the lengths of the transformed axes, yielding 100 by 200 at unit scale. A floating strategy that clamps or snaps against the viewport uses the wrong edge in each axis.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: nested SVG extent falls back to screen-axis bounds
- confidence: sure

## An accepted preview can change without notifying drag subscribers
- where: src/dnd/DragEngine/engine.ts:520 (takeSample)
- scenario: A mounted strategy uses its viewport in its `land` hook to assign an incoming pane a size. Hold the pointer over an accepted append and change that viewport through the host while keeping the registered screen frame and order fixed. The measured trial dependency changes, so reading `previewOutcome` can now yield a different prospective tree. The frame leaves the same public hover and only compares trial outcomes when an order-control registration saved a prior outcome. A subscriber painting that preview receives no update for the new size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview comparison limited to order-control changes
- confidence: likely

## Keyboard moves can leave focus in a withheld tab under store-backed order control
- where: src/dnd/DragEngine/accept/check.ts:460 (reparentChecks)
- scenario: Move a focused pane by keyboard into a stack that keeps its current active tab. Register a destination `storeOrderCommit` that applies the proposed cross-parent move using `store.moveNode` and leaves the active tab alone. The callback's store writes run inside both trial and commit, but the mere presence of an order owner skips `keyboardMoveShown`. The pane moves into an inactive tab while remaining focused. The keyboard move should enforce its focus visibility check on the store-backed result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all controlled orders treated as deferred host writes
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
