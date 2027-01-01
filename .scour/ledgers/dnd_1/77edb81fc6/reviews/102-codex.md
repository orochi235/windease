## A new stack view can take its tear size from a different view
- where: src/dnd/DragEngine/commit/tear.ts:105 (tearSizeReader)
- scenario: Mount two views of a stack at different sizes. Register the smaller view with a drawn-placement reader, then register the larger view without one. Start a headless drag or a controller drag without an initiating element. Merging the registrations takes the larger view's frame and inherits the smaller view's drawnPlacements. The reader uses the smaller tab body ahead of laying out at the selected frame's extent, so the torn pane gets the other view's size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragController.ts
- size: function
- cause: drawn placements are inherited across geometry owners
- confidence: sure

## A split handed to a nested container skips the hovered strategy's admission
- where: src/dnd/DragEngine/accept/check.ts:265 (admitsOutcome)
- scenario: Register an outer target with a custom strategy whose canAccept refuses the dragged pane and a drop-intent resolver that returns a split onto a grandchild. The grandchild's immediate parent accepts the split. The engine checks the outer target's config and policy, then runs only the immediate parent's canAccept. With no outer acceptPolicy override, the outer target still receives a drop gesture its strategy refuses.
- evidence: read
- severity: medium
- size: function
- cause: redirected hover checks stop before strategy admission
- confidence: likely

## Equivalent strategy lookups defeat hover trial reuse
- where: src/dnd/DragEngine/accept/trial.ts:147 (trialFor)
- scenario: Supply a getStrategy callback that returns a fresh strategy descriptor containing the same hooks on every lookup, as the promoted-destination test in DragEngine.live-admission.test.ts does for its probe strategy. Sweep the pointer within one insertion seam without changing the store or any measurements. The cache keys the fresh strategy object by identity, so every sample reruns the speculative move and admission. Its strategy dependency check also compares by object identity. Equivalent descriptors should reuse the trial for that seam.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy descriptor identity used as the cache input
- confidence: sure

## Opening a row of collapsed drop targets takes quadratic work in one pointer sample
- where: src/dnd/DragEngine/accept/verdicts.ts:128 (resolve)
- scenario: Extend the row of empty containers in the outcomes test “asks empty containers nothing new while a collapse policy re-reads drag.accepts” to a large row. The first hover trial records a miss for each child. Resolving each miss probes that child's drop site, whose branch visibility assessment rebuilds its shared parent's row via childrenShowing. The collapse policy disables that function's row memo, so even when the final layout answer is cached, each of the N probes projects N siblings on the same pointer sample.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/branch.ts, src/showing.ts
- size: design
- cause: settling each child independently rebuilds the shared row
- confidence: sure

## A retained collapse query can borrow the next drag’s source measurements
- where: src/dnd/DragEngine/engine.ts:459 (acceptsDuringDrag)
- scenario: Render two views of one source container with different content measurements and retain the first drag's CollapseDrag as in DragEngine.collapse.test.ts. After canceling it, start a drag of another pane in the other view. Query the retained object's accepts for a destination that checks the original pane's natural width. The detached world still uses the engine's naturalSizeOf closure, which reads the second drag's source view for any sibling in that parent. The retained query can reverse its answer solely because an unrelated drag started in the other view.
- evidence: read
- severity: low
- size: design
- cause: detached probe shares active drag measurements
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
