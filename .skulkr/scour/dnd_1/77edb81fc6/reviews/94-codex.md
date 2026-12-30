## A wrapper ID callback can replace the pane a structural drop wraps
- where: src/dnd/DragEngine/accept/planned.ts:39 (plannedDrop)
- scenario: A split target names pane B. The host's makeSplitId callback rebuilds B under the same ID in the same container, then returns a wrapper ID. The site recheck sees the same source and parent and accepts the replacement B. The original split offer should be discarded when the pane it was made for no longer exists.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: site revalidation omits incumbent identity
- confidence: sure

## A tear can apply the previous destination strategy after geometry changes it
- where: src/dnd/DragEngine/accept/planned.ts:39 (plannedDrop)
- scenario: A headless host changes the destination from floating to desktop during its tear geometry callback. Both strategies support floating and the node keeps its ID and lifecycle. The recheck returns the new site with the old tear plan, whose float hook can write floating state and metadata into the desktop. The plan should be discarded or recomputed for the new strategy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: tear plan keeps a strategy read before a host callback
- confidence: sure

## A preview can be refreshed after its drop target has unregistered
- where: src/dnd/DragEngine/engine.ts:195 (previewOutcome)
- scenario: With the DOM frame scheduler, unregister the accepted target while leaving its container in the store, then refresh its saved PreviewOutcome before the next frame. The old candidate still matches publishedCandidate, so the getter can produce another accepted projection for the unregistered target. Refresh should return undefined as soon as the registration that offered the drop is gone.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts
- size: function
- cause: preview refresh checks the published candidate but omits target registration
- confidence: sure

## A tear can keep reading a registration after it switches to another view
- where: src/dnd/DragController.ts:911 (preferSourceView)
- scenario: Start a tab drag in the first of two views of its stack. A drop target registered with an element getter switches that getter to the second view while the drag is active, without changing its options. After the source target has been resolved once, the registration revision stays the same and the cached target now measures the second view. The tear should use the initiating view while it is available.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source target membership cached by registration revision instead of current element
- confidence: sure

## A collapse policy makes sibling drop targets recompute the same row for every overlapping hit
- where: src/dnd/DragEngine/branch.ts:22 (dropBranchVisible)
- scenario: Overlap many registered container panes under a desktop root and install a collapse policy for an unrelated tray. At a point in the overlap, hit testing checks each pane's branch separately. Every check asks childrenShowing for the same desktop row, and the presence of the collapse policy disables that function's memo even if it says nothing about the desktop panes. Each pointer sample builds and checks the entire sibling row once per hit instead of once per row.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/showing.ts
- size: design
- cause: no sample-local sharing of sibling visibility answers
- confidence: sure

## Direct collapse admission probes never trim their kept answers
- where: src/dnd/DragEngine/accept/verdicts.ts:76 (AcceptVerdicts.answer)
- scenario: A host saves the drag object and subsequently calls its supported accepts method as panes mount and unmount. With no outer hover or preview settlement, every call runs trim while its own ID is still in the asking set. After the ID is removed, nothing runs trim. The saved drag also loses the engine's node-removal listener when the drag ends, so both kept and used entries can accumulate for every probed ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pruning happens before the outermost probe leaves the asking set
- confidence: sure

## Release can commit after the layer under the pointer gives way to a layer elsewhere
- where: src/dnd/DragEngine/engine.ts:819 (checkPointer)
- scenario: Register two views of one container at different positions. The upper layer's resolver synchronously closes its own view during the final release hit check and returns the same insert intent. The engine already checked that layer's geometry and only validates the merged registration afterward. The lower layer keeps the merged target present, so the drop can commit while neither live view is under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effective layer identity is checked before the intent callback only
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
