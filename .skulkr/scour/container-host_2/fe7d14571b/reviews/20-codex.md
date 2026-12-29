## Placement controls can retain callbacks after their host is destroyed
- where: src/container-host/placement.ts:59 (registerPlacementControl)
- scenario: Keep a host reference in an asynchronous UI task, destroy the host during unmount, then let the task finish registering its child's placement control. The registration adds the callback to the destroyed host's map after teardown has cleared it. The dead host retains the callback and anything it captures until the caller explicitly releases it or the host is collected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registration lacks a destroyed-host guard
- confidence: sure

## Cell picking combines published grid geometry with an unpublished source footprint
- where: src/container-host/strategy-calls.ts:245 (cellAt)
- scenario: On a throttled store, widen a dragged pane from one column to two while its source view still shows the one-column version. Call the target grid host's cellAt with that pane's ID. The grid options and residents come from the published view, but incomingLayoutItem reads the new span from truth. A slot that fits the displayed pane can be refused before the width change publishes.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: mixed store views during cell picking
- confidence: sure

## The source host can retain a departed pane's final content measurement
- where: src/container-host/wire.ts:102 (removeBinding)
- scenario: In a headless host on a throttled store, move a content-sized pane to another container. Before the move publishes, report a new measurement through the source host's setNaturalSize while that host still draws the pane. Publication takes the pane away, but cleanup compares the latest size object with the one captured when truth moved and skips deletion. The old host retains a measurement for a pane it no longer draws, and can keep one per departed pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement value identity used as binding identity
- confidence: sure

## An affordance that toggles fill throws on a resize-locked pane
- where: src/container-host/placement.ts:177 (applyPlacements)
- scenario: A custom strip wrapper exposes a click affordance that makes the selected child fill the row by proposing `{ fill: true }`. The handle can remain visible for other selections, so it declares no fixed `affects` list. With a resize-locked child selected, the host misses the resize key and reaches assertPlacementPatch, which throws LockedError. The equivalent size proposal is refused without throwing.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: duplicate resize-key checks omit fill
- confidence: sure

## A nested strategy's limits stay cached after a preferred size change
- where: src/container-host/wire.ts:208 (changed)
- scenario: Put a group with a custom limits hook in a strip. The hook uses each child's preferred width as its minimum width, so the outer strip reserves at least that much for the group. After the outer host has cached layout, increase a grandchild's preferred width with setHints. The limits hook receives the new hint on a fresh layout, but neither the hints event nor the unthrottled subscription invalidates the outer host, so it continues using the old minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested invalidation assumes limits hooks only read selected hints
- confidence: sure

## A rejected placement batch can leave an affordance's config write committed
- where: src/container-host/strategy-calls.ts:389 (dispatchAffordance)
- scenario: A custom resize handle updates its container's splitter config through updateContainerConfig and returns a paired size proposal for a pane chosen at dispatch time. The pane is resize-locked, and the handle has no fixed affects list because its target is chosen by the strategy. applyPlacements refuses the resize with a normal return, so the outer mutation commits the config write and reports a change. The divider and pane can then disagree even though the requested resize was refused.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: proposal refusal and successful completion share a return value
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 6 -->
