## An insert bypasses accepts: false when it dissolves the hovered group
- where: src/dnd/DragEngine/accept/check.ts:82 (admitsOutcome)
- scenario: A hovered autoUnsplit group with accepts: false contains just an autoPrune stack with one draggable pane. Give the stack no float tear and offer a plain insert of the pane into the outer group. The move empties and prunes the stack, then lifts the pane through the outer group. Once that group is gone, admission returns true without checking its accepts rule. The gesture should be refused and the tree should stay intact.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: destination rules read only after the destination has been removed
- confidence: sure

## A cached rejection survives changes to the target's live accept policy
- where: src/dnd/DragEngine/accept/outcomes.ts:30 (DropTrials.reuseOrRun)
- scenario: Register a drop target with a stable acceptPolicy that reads a mutable permission flag. Hover while the flag is false, then enable drops and move within the same insertion seam. The store version and plan are unchanged, so every hover and the release reuse the false verdict. The release cancels before the fresh commit check can ask the policy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: trial cache treats host policy answers as store-versioned data
- confidence: sure

## Acceptance keeps using an old content measurement at the same seam
- where: src/dnd/DragEngine/accept/trial.ts:123 (trialFor)
- scenario: A target admits a content-sized pane only if its natural width is at most 100. Hover while the pane measures 120, then let its content shrink to 80 while it is still dragged. A host updating what naturalSizeOf returns need not write to the Store or change the seam. The trial keeps its old refusal, even at release, although a fresh check would admit the pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragController.ts
- size: design
- cause: trial key omits host measurements
- confidence: sure

## An accept policy cannot look up its own object-keyed configuration
- where: src/dnd/DragEngine/accept/check.ts:303 (copyPolicyData)
- scenario: A strategy option contains a Map keyed by an object the host retains. Its accept policy closes over that key and checks whether the arriving item is in the configured set for that key. The store's configuration retains the key identity, but the policy receives a map with a cloned key, so a valid lookup misses and the gesture can be refused. The strategy itself receives the original map and can answer the lookup correctly.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: line
- cause: policy copy changes Map key identity
- confidence: sure

## A collapse-dependent drop can use an obsolete answer after a real store change
- where: src/dnd/DragEngine/accept/verdicts.ts:26 (AcceptVerdicts.answer)
- scenario: A drop onto a strip depends on an empty rail's collapsed extent, and the rail's collapse policy asks drag.accepts(rail). First let the rail accept and hover so its answer is kept. Then lock the rail against accepting while the pointer stays over the strip. The store change invalidates the strip's trial, but the new trial and the final commit both read the rail's old true answer inside their operation. Because the answer exists, neither queues a fresh check. The strip can still admit the drop using an extent that the rail's current lock would rule out.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: design
- cause: kept collapse dependencies have no store-version invalidation
- confidence: sure

## A headless scroller carries pending motion from one drag into the next
- where: src/dnd/DragEngine/engine.ts:623 (DragEngine.clear)
- scenario: A headless host implements scroll.by and scroll.reset to accumulate fractional motion. Sample near its edge until it has a fractional step pending, then release or press Escape while still at the edge. The engine cancels sampling and forgets the scroll target without invoking reset. The next drag into the same edge starts with travel left over from the old drag.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: teardown clears the scroller reference without resetting the host
- confidence: sure

## A tear retrials the whole source departure on every hover sample
- where: src/dnd/DragEngine/accept/outcomes.ts:35 (DropTrials.reuseOrRun)
- scenario: Drag one tab from a large stack onto its nearly empty floating ancestor. Each sample creates an uncached tear trial that calls floatNode and moveNode. moveNode copies and scans the entire source stack's child order before the trial rolls back, so per-sample admission work grows with the number of source siblings even if the destination has one item and canAccept is constant-time. The varying cursor should not force a whole source departure on the admission hot path.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: cursor-dependent tear trials repeat cursor-independent tree work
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

<!-- done: 7 findings, files read: 13 -->
