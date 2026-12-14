## Updating the incoming item at the same drop position leaves the preview stale
- where: src/container-host/inputs.ts:60 (setPreview)
- scenario: A binding calls setPreview again for the same insert ID, cursor and index with an updated insertItem carrying a larger preferred size. Equality ignores insertItem, so the host keeps the old item and shows its old size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted preview field in equality
- confidence: sure

## A successful split preview can report that the layout is committed
- where: src/container-host/compute.ts:179 (compute)
- scenario: Use a custom parent strategy that returns placements without the optional isPreview field and a registered split strategy that successfully subdivides the target. The host replaces the target rect and inserts the source rect but reports isPreview false, despite the placements now depicting the hypothetical split.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview flag delegated to the parent after the host changes placements
- confidence: sure

## Empty layouts share writable collections across hosts
- where: src/container-host/compute.ts:27 (EMPTY)
- scenario: A headless binding adds fallback geometry to the declared Map on a pre-measurement layout. Another unmeasured or flow host now reports that same foreign placement because the shallow spread shares the Map. The affordance and unplaced arrays have the same issue.
- evidence: read
- severity: low
- fix: src/container-host/types.ts
- size: design
- cause: mutable collections shared by a module-level default
- confidence: sure

## A detached host can install DOM bindings that destroy leaves running
- where: src/container-host/host.ts:267 (destroy)
- scenario: Construct a detached host, call observeScroll to set up measurements, then call destroy before the host attaches. The scroll listener remains on the element and retains the host state. The same early return skips observers and pointer listeners installed before attach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached state doubles as the cleanup guard
- confidence: sure

## A reserved placement key can leave a multi-pane gesture partially committed
- where: src/container-host/placement.ts:106 (applyPlacements)
- scenario: A custom strategy reuses a child's whole placement bag for the second proposal in a two-pane resize, carrying over its existing pinned index along with the new size. Both proposals pass the host's preflight. Store.patchPlacement applies the first resize and throws pinned-reserved on the second, leaving the first committed. A controlled owner instead receives a proposal the store would refuse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing reserved-key validation before mutation
- confidence: sure

## Placement controls survive a child's removal and intercept gestures on its replacement
- where: src/container-host/wire.ts:62 (wire)
- scenario: A headless host registers a placement owner for a child, unregisters the child, then creates an uncontrolled child with the same ID in the same parent. The next resize calls the removed owner's callback and skips the store write. Repeated removal of distinct controlled children also retains their callbacks until the host is destroyed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child teardown clears measurements only
- confidence: sure

## A custom cell hit-test receives different state from the layout it hit-tests
- where: src/container-host/strategy-calls.ts:13 (cellAt)
- scenario: A custom grid returns a default track model in initialState and uses it in layout and cellAt. Before the first state write, layout sees that model but cellAt receives undefined and either misses cells or throws when reading the model.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cellAt skips strategy state initialization
- confidence: sure

## Changing an incoming child's size can leave its cached drop preview stale
- where: src/container-host/wire.ts:71 (wire)
- scenario: A drag previews inserting a child from another container. While the pointer is stationary, the source's preferred size changes via setHints. The destination preview reads the incoming child's hints on compute, but that child is outside its child order and the destination's container ref stays the same. The destination keeps drawing the old size until another input invalidates it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview source missing from layout invalidation dependencies
- confidence: sure

## A command can run the outgoing strategy and write its state into the replacement
- where: src/container-host/strategy-calls.ts:72 (command)
- scenario: With store throttling enabled, replace an assigned page strategy with a different strategy and call host.command in the same task, before publication. The host resolves the old published strategy and writes its page state into the new truth container, even though setStrategy cleared the old strategy's state and layout already resolves the new strategy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: command selects the strategy from the published record
- confidence: sure

## An affordance can still mutate a container after it switches to flow rendering
- where: src/container-host/strategy-calls.ts:35 (dispatchAffordance)
- scenario: A binding holds a previously rendered strip gutter and switches the parent to hints.render flow before delivering a queued drag event. Layout now exposes no affordances, but dispatch recomputes the strip without checking render mode, finds the old gutter ID and changes pane sizes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dispatch bypasses layout's flow check
- confidence: sure

## A locked resize proposal can still change the strategy's state
- where: src/container-host/strategy-calls.ts:65 (dispatchAffordance)
- scenario: A custom affordance without affects returns a size proposal for a resize-locked pane and a new ratio from reduce. applyPlacements refuses the proposal, but dispatch continues and writes the ratio. A layout that uses that ratio subsequently resizes the pane despite the refused gesture.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: placement rejection is indistinguishable from success to dispatch
- confidence: sure

## Null strategy state is replaced with the initial state
- where: src/container-host/state.ts:112 (currentState)
- scenario: A custom strategy uses null as the result of its documented command hook to clear a selection and a non-null default from initialState. The command stores null successfully, but the following layout starts with the selected default again. The store defines undefined as its absent-state sentinel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback on opaque strategy state
- confidence: sure

## Re-registering the same placement callback makes old cleanup remove the new binding
- where: src/container-host/placement.ts:46 (registerPlacementControl)
- scenario: A headless renderer replaces its placement-control registration with the same stable commit function, then invokes the previous registration's teardown. The teardown still matches by callback identity, so the next gesture silently writes to the store instead of calling the current owner.
- evidence: read
- severity: low
- fix: src/container-host/state.ts
- size: function
- cause: callback identity used as registration identity
- confidence: sure

## Moving a content-sized pane away and back in one update can stop its measurement
- where: src/container-host/wire.ts:89 (wire)
- scenario: Move a measured pane out and back within one synchronous transaction. The outbound event unobserves its element and clears its natural size. If React commits only the final tree, MeasuredContent keeps the same ID and observe callback, so its effect never rebinds and future content resizes leave the pane at its fallback size.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: design
- cause: store transit tears down a binding whose element can survive the transit
- confidence: sure

## Landing hooks can miss the arriving item under store throttling
- where: src/container-host/strategy-calls.ts:93 (land)
- scenario: With throttling enabled, move an icon into a desktop whose inner strategy has a land hook. The move's synchronous event lists the icon in ids, but visibleItems reads the previous published child order. Desktop classifies arrivals against items, so it skips forwarding the icon's landing. With immediate publication the same move forwards it.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: synchronous arrival hook reads a lagging child projection
- confidence: sure

## A placement owner can lock the parent before the same gesture writes state
- where: src/container-host/strategy-calls.ts:65 (dispatchAffordance)
- scenario: A strategy proposes sizes for one uncontrolled pane and one controlled pane and also returns new state from reduce. The controlled pane's commit callback locks the parent after receiving the proposal. The uncontrolled pane has already changed, and the subsequent setContainerState throws LockedError because the host checked arrange only before calling the placement owner.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: external placement callbacks run between dependent store writes
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 16 findings, files read: 10 -->
