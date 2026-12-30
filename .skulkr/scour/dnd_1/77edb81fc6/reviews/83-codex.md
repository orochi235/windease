## A modal drop can mark the background copy of its target
- where: src/dnd/DragController.ts:525 (requestFrame)
- scenario: Mount two views of the same destination, with the later registration behind a dialog opened by showModal(). Hover the copy in the dialog. The sample scopes target resolution to the dialog and stamps the dialog copy. The frame then reflects the same hover after that scope restores dropModal, so elementOf picks the later background registration, removes the stamp from the dialog copy, and applies it behind the dialog. The visible destination should keep its feedback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hover reflection resolves the element outside the sample's modal scope
- confidence: sure

## A modal hover's preview can use the background view's acceptance policy
- where: src/dnd/DragController.ts:496 (previewOutcome)
- scenario: Register two mounted views of the same container, one in a native modal that accepts the drop and a later one behind it whose acceptPolicy refuses. The controller scopes the pointer sample to the modal and publishes an accepted hover. When the React preview hook reads previewOutcome during render after the scope ends, trialFor resolves the registrations again, selects the background policy and returns no preview. The accepted modal view should supply the preview trial.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: preview trials resolve layered registrations without the hover's modal scope
- confidence: sure

## Release rechecks an accepted modal drop against a background registration
- where: src/dnd/DragEngine/engine.ts:753 (drop)
- scenario: Register a destination in an open native dialog with a policy that accepts and register a later background view of the same destination with a policy that refuses. Both hover and the release sample accept under the dialog's scope. After the sample restores the scope, Gesture.release calls permits again and resolves the background policy, so the pane stays in its source. The release should use the dialog's policy throughout. If both policies accept, commit preparation still reads geometry outside the scope, so a tear can use the background view's layout origin.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: release's scoped hit-test ends before gesture admission and commit
- confidence: sure

## The tear commit rechecks the destination but keeps an obsolete pointer mapping
- where: src/dnd/DragEngine/engine.ts:792 (commitDrop)
- scenario: Tear a tab into a floating ancestor drawn in a displaced preview. On the release sample a synchronous drag subscriber updates the preview geometry, moving the ancestor's measured frame and changing the point returned by its parent's childPoints mapping. The re-hit still finds the same ancestor, so sameCandidate passes even though the mapped cursor differs. Commit passes the old mapped point to tearInputAt, which subtracts the new frame's origin, placing the tab away from the cursor.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/hover.ts
- size: function
- cause: release candidate equality ignores the tear point
- confidence: likely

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

<!-- done: 4 findings, files read: 15 -->
