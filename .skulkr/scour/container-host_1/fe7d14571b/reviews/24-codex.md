## A queued content mutation can leave ancestry observers on the old parent
- where: src/container-host/dom.ts:229 (observeNatural)
- scenario: Move an observed max-content pane between parents, then let another pane's max-content measurement run before the mutation callback. That measurement drains the move record and queues only remeasure, skipping watchAncestry. The moved pane can then miss an inherited font-size change on its new parent when its assigned content box stays the same.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drained mutations skip ancestry reconciliation
- confidence: sure

## A former scroll ancestor stays registered while the pointer is active
- where: src/container-host/dom.ts:358 (observePointer)
- scenario: Reparent a bound element with a stationary mouse inside it. The frame loop reprojects the point but keeps the old ancestor and shadow-root sets. The adapter retains the old subtree and its scroll subscriptions until the pointer leaves, blurs, or the binding is disposed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ancestry captured only on pointer entry
- confidence: sure

## Drag changes can leave a promoted pane at the old collapsed size
- where: src/container-host/inputs.ts:156 (collapseKey)
- scenario: In a strip host, include a two-pane auto-unsplitting group by ID along with the dragged pane. Preview moving the dragged pane out of that group into the strip, leaving an empty container as the promoted survivor. The preview includes the survivor through the old group's ID, but collapseKey applies the raw ID filter to the survivor and excludes it. A collapse policy that varies the survivor's extent with drag.accepts therefore leaves stale preview geometry on a setDrag update.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: preview cache compares a different set of layout items
- confidence: sure


## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 3 findings, files read: 6 -->
