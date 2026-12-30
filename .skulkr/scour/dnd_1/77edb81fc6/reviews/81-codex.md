## A resting hover inside a modal stamps the background copy of the drop target
- where: src/dnd/DragController.ts:892 (reflectHover)
- scenario: Register a container view inside a native modal and a newer view of the same container behind it. The scoped sample correctly stamps the modal view. The frame loop then calls reflectHover after the modal scope has been restored, so elementOf picks the background view, removes the modal view's attribute, and marks the background view instead.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: hover reflection resolves the element again outside the hit-test scope
- confidence: sure

## Release can substitute a background layer's policy for the modal target's policy
- where: src/dnd/DragEngine/engine.ts:753 (drop)
- scenario: Register a target inside a native modal with an accepting policy and a newer layer for the same ID outside it with a rejecting policy. The scoped release sample accepts the modal layer. Gesture.release rechecks permission after that scope has ended, so the merged target now exposes the background policy and the drop is refused. With no background veto, commit-time geometry and policy reads can still use the background layer.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: release scopes the pointer samples but leaves permission and commit outside the scope
- confidence: sure

## A preview read can reopen the drop trial against a background policy
- where: src/dnd/DragEngine/engine.ts:191 (previewOutcome)
- scenario: Let an insert target in a native modal accept the drag and register a newer background layer for the same ID that refuses it. A host reading previewOutcome after the frame sees an accepted hover, but the getter reruns the trial with the now-unscoped layers. The background refusal removes the preview for an accepted hover.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: preview trial resolves the layered target outside the sample's modal scope
- confidence: sure

## A replacement controlled-order callback can change layout without publishing the new preview
- where: src/dnd/DragEngine/engine.ts:899 (samePreview)
- scenario: While an insert hover is accepted, replace one store-backed order callback with another that writes the same order and changes a pane's preferred size with setHints. The new trial contains the size the drop will commit. The cursor, intent, order and compared preview fields all match, so subscribers receive no update to display that size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview equality omits layout inputs changed by the controlled commit
- confidence: sure

## A native modal in a closed shadow root can expose background drop targets
- where: src/dnd/DragController.ts:387 (constructor)
- scenario: Open a native modal in a closed shadow root that contains a registered target, then drag over its backdrop with a background target under the pointer. Document hit-testing retargets to the shadow host, and nativeModalAt can descend only through an open shadowRoot. The controller already follows the closed root but does not pass it to modal detection, so it can offer and drop on the background target through the backdrop.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: modal hit-testing omits known closed shadow roots
- confidence: likely

## A cached redirected drop ignores changes to the final destination's strategy
- where: src/dnd/DragEngine/accept/check.ts:467 (admitsTarget)
- scenario: A headless host supplies getStrategy from a mutable registry. A land hook redirects the pane from the hovered container to another parent. If the host replaces only that other parent's strategy with one whose canAccept rejects, keeping the store and registrations unchanged, stationary hover can retain the old acceptance until release. The trial keys the initial strategy and checks the redirected target's registration, but never validates the strategy that decided the redirected admission.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redirected strategy identity is missing from trial dependencies
- confidence: sure

## A controlled hover trial scans the entire order-owner registry
- where: src/dnd/DragEngine/commit/apply.ts:153 (commitOrder)
- scenario: Drag a pane between seams in a small controlled container while a dashboard has many unrelated controlled containers registered. Each uncached trial copies and scans all owners to discover whether any is store-backed. The hover work grows with the whole registry even though the moved pane and the affected rows stay the same size.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: registry-wide owner classification inside each trial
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
