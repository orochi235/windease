## An insert that dissolves its destination bypasses that destination's strategy
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: Drag the only child of an auto-pruning wrapper into its auto-unsplitting parent. The wrapper disappears and the parent promotes the dragged child into the grandparent. The original destination's config and acceptPolicy are consulted, but its strategy is looked up on the now-missing node, so a destination strategy that refuses the drop is bypassed on hover and at commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: strategy resolved after destination disappears
- confidence: sure

## Keyboard admission loses the measured size of an unsplit survivor
- where: src/dnd/DragEngine/accept/check.ts:150 (reparentChecks)
- scenario: Move a pane out of a two-child auto-unsplitting group into the group's parent, which has another focusable child to serve as the navigation target. The group's content-sized survivor is promoted into that parent. A destination strategy that requires its measured width accepts the pointer version using the old group's natural-size reader, as in DragEngine.structural-safety.test.ts. Keyboard admission consults only the new parent, where the survivor has yet to be mounted, and can reject the same transfer.
- evidence: read
- severity: medium
- size: function
- cause: keyboard policy context omits promoted child's old parent
- confidence: sure
## Pointer-up can commit after a subscriber queues a newer pointer sample
- where: src/dnd/DragEngine/engine.ts:546 (drop)
- scenario: Use a deferred frame scheduler, as DragController does. A subscriber that receives the release sample for target A immediately calls updateHoverByPoint with a point over target B. That call queues the new point without touching lastSample, so the release commits into A and teardown discards B's pending point. The same subscriber supersedes the release with the inline scheduler.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/samples.ts
- size: function
- cause: release checks processed coordinates only
- confidence: sure

## Release revalidates a target's bounds without revalidating its intent
- where: src/dnd/DragEngine/engine.ts:603 (commitDrop)
- scenario: On the release hover notification, a host moves a grid's contents or tab seams under the stationary pointer and calls refreshHoverGeometry with a deferred scheduler. The target still covers the pointer and its resolver is the same function, but that function now returns a different cell or seam. Commit uses the former offer and clears the queued refresh instead of detecting that the pointer's destination changed.
- evidence: read
- severity: medium
- size: function
- cause: resolver identity stands in for its current result
- confidence: sure

## Tear sizing counts tabs the source host excluded from layout
- where: src/dnd/DragEngine/commit/tear.ts:95 (tearSizeReader)
- scenario: A ContainerHost for a tear-enabled stack uses includeChild to omit one visible child. With tabs set to stacked and tabSize set to 24, the mounted layout reserves 24 pixels per included tab. The tear re-lays out every visible child, reserves an extra 24 pixels for the omitted tab, and floats the dragged child with the resulting smaller body.
- evidence: read
- severity: medium
- size: function
- cause: tear size projection ignores the host's child filter
- confidence: sure

## An unchanged drop trial can retain a stale collapse answer after a dependent target is remeasured
- where: src/dnd/DragEngine/accept/verdicts.ts:27 (answer)
- scenario: A collapse policy for an empty pane in target A uses drag.accepts(B), and target B's strategy admits the source only when a content-sized resident there is narrow enough. On the first sample over A the engine settles B and caches A's trial. After the resident in B is remeasured with the store and registrations unchanged, another sample over A reuses the trial. A never recorded B's measurement, and B's kept verdict is still current by generation, so A's item collapse and admission keep the old answer.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: dependent verdict measurements are absent from the consuming trial
- confidence: likely

## An admitted hover can display a seam that the settled trial moved around pins
- where: src/dnd/DragEngine/engine.ts:423 (sample)
- scenario: Drag into a target whose requested seam is occupied by a pinned child. Its acceptPolicy admits only when an empty resident's collapse policy opens it based on drag.accepts for another eligible target. On the first sample the landing projection uses the provisional false for that other target and reports the original seam. The offer settles the dependent verdict and admits the drop, but it publishes the already-built candidate without reading the now-accepted trial's landed order. The displayed insertion seam can differ from the slot used on release.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/landing.ts, src/dnd/DragEngine/targets.ts
- size: function
- cause: seam projection runs before dependent verdicts settle
- confidence: sure

## An accept policy can mutate live store config through a copied Map's keys
- where: src/dnd/DragEngine/accept/check.ts:303 (copyPolicyData)
- scenario: A custom strategy uses a config Map keyed by ordinary objects. Its acceptPolicy narrows the supplied option with instanceof Map and annotates a key while evaluating the proposed drop. The copied Map still shares the key object with store config, so the annotation survives a rejected trial without an event or journal entry. The repository already handles Map-valued strategy options in same-config.ts.
- evidence: read
- severity: medium
- size: function
- cause: policy copy preserves mutable Map key references
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 8 findings, files read: 13 -->
