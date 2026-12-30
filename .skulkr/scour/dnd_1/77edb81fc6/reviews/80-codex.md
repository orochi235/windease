## A modal drop can highlight the same destination's background registration
- where: src/dnd/DragController.ts:892 (reflectHover)
- scenario: Register an element inside a native modal and then an element behind it for the same container ID. A hover sampled inside the modal initially stamps the modal registration. The controller's frame loop calls reflectHover again after the modal scope has ended, picks the newer background registration, and moves the drop indicator there even though the pointer is still over the modal destination.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: hover painting resolves the layer outside the hit-test scope
- confidence: sure

## Release can apply a background registration's policy to a modal destination
- where: src/dnd/DragEngine/engine.ts:753 (drop)
- scenario: Register a drop target inside a native modal with an accepting policy, then register a background view for the same container ID with a refusing policy. The modal registration wins during the scoped hover and release sample, so the target shows as accepted. Gesture.release then runs permits outside that scope, resolves the newer background policy, and rejects the release. The final commit also leaves the scope after its hit test, which can select the background view's geometry for a tear.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: modal layer filtering ends before release admission and planning
- confidence: sure

## Preview reads can use a different policy from the accepted modal hover
- where: src/dnd/DragEngine/engine.ts:191 (previewOutcome)
- scenario: Render the same destination in a native modal and in a background view, with the background view registered later and refusing the drop. After the scoped sample accepts the modal destination, React reads previewOutcome during render. The getter retries the trial outside the modal scope and the background policy refuses it, so the accepted modal hover has no trial-backed preview.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: deferred preview lookup loses the sample's layer scope
- confidence: sure

## A redirected hover keeps the old strategy's admission verdict after a strategy lookup changes
- where: src/dnd/DragEngine/accept/check.ts:467 (admitsTarget)
- scenario: A destination's land hook routes arrivals to a second container, whose strategy is supplied by DragEngineOptions.getStrategy. Replace that strategy in the host's registry with one that refuses the pane, without changing either container's strategy ID or its drop registration. Repeated samples of the same plan keep the old accepting trial because the cache keys the hovered destination's strategy and tracks the redirected container's registration, but never tracks the strategy resolved for the redirected container. Release clears the cache and then refuses the seemingly accepted drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing trial dependency on the redirected strategy
- confidence: sure

## A transformed overflow ancestor clips drop targets inside a top-layer dialog
- where: src/dnd/DragController.ts:204 (eachClip)
- scenario: Open a native modal from inside a transformed wrapper with overflow hidden. Place the dialog so some of its drop target is visible beyond the wrapper. The browser draws the dialog in the top layer, but eachClip walks past the dialog to the transformed ancestor and intersects the drop target with that ancestor's client viewport. Hovering the visible part beyond the wrapper therefore finds no target.
- evidence: read
- severity: medium
- fix: src/element-frame.ts
- size: function
- cause: clip traversal crosses the top-layer boundary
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
