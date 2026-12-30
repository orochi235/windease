## An unusable accept-policy answer bypasses the documented fallback semantics
- where: src/dnd/DragEngine/accept/check.ts:502 (policyVerdict)
- scenario: An accept policy returns null through the documented policy refusal convention → the check treats it like undefined and a permissive strategy accepts the drop, although the Policies section of docs/concepts.md says null refuses.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: design
- cause: policy refusal convention differs from the accept-policy contract
- confidence: sure

## Mixed-order hover discards store-backed changes that release requires for admission
- where: src/dnd/DragEngine/commit/apply.ts:185 (commitOrder)
- scenario: A store-backed source owner hides a placeholder in the destination as its contribution to a transfer, and a host-backed destination owner will move the pane. The destination has accepts.max of 1 and its placeholder is its sole visible child. The source owner leaves the pane in the source, as in the existing mixed-order test. Hover rolls back the placeholder hide before trying the move, counts two visible children, and refuses. Release's final check would run the bare move over the hide and count one. With a permissive destination, the same missing store-backed changes make the preview draw the placeholder that the commit hides.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host-deferred move is trialed after rolling back the store owner's writes
- confidence: sure

## A modal drop can use different registration layers on hover and release
- where: src/dnd/DragEngine/engine.ts:803 (DragEngine.commitDrop)
- scenario: Register the same container in a native modal and in the page behind it, with the page layer registered last and refusing drops. Hit testing and hover admission inside the modal scope use the modal layer and accept. Release's gesture permission check and final admission run outside that scope, where the newer page layer becomes available and can refuse the same drop. With two permissive layers on a tear target, final planning can instead read the page layer's coordinate conversion and float the pane at the wrong position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: modal scope covers the release hit test but excludes release admission and planning
- confidence: sure

## Hover can accept a move whose landing hook destroys the dragged pane
- where: src/dnd/DragEngine/accept/check.ts:112 (admitsRedirect)
- scenario: A destination strategy's land hook unregisters the arrival, for example when it merges a duplicate into an existing pane. Hover trials see no settled parent and report acceptance with a preview that removes the source. Final release detects that the initiating lifecycle no longer belongs to the source and rolls everything back. The accepted hover and commit should agree about this transfer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent settled pane is treated like an unchanged destination
- confidence: sure

## A modal drop target is clipped by ancestors outside the modal
- where: src/dnd/DragController.ts:196 (eachClip)
- scenario: Open a native modal from inside a short overflow-hidden panel, with a registered drop target in the dialog extending beyond the panel. The browser paints the dialog in the top layer beyond that panel, and readElement admits the target into the modal scope. The clip walk still reaches the outer panel and intersects the target with it, so the visible part of the target beyond the panel fails hit testing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor clipping continues across the native modal boundary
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

<!-- done: 5 findings, files read: 15 -->
