## Acceptance counts an auto-pruned source group as a surviving destination child
- where: src/dnd/DragEngine/accept/prospective.ts:25 (prospectiveItems)
- scenario: A zone with accepts.max of 2 holds a panel and an auto-pruning group with one tab. Drag the tab directly into the zone. The prospective list counts all three visible children and rejects the drop, even though moving the last tab removes its old group and leaves the zone with two children.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: source departure is projected only for direct children
- confidence: sure

## Hover projects docking cleanup when a controlled source prevents that cleanup from committing
- where: src/dnd/DragEngine/accept/check.ts:74 (checkAccept)
- scenario: Drag a child with floating placement from a controlled floating container into an uncontrolled stack configured with tear: 'float', using an ordinary insert. The stack's policy sees the floating keys removed and accepts. Commit hands only an order change to the source callback, so the ordinary host reparent retains the floating keys and never performs the docking cleanup. The same dock into a controlled destination is rejected.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: line
- cause: the docking guard checks only destination order control
- confidence: sure

## A tear uses the stack size from the first hover after the stack resizes
- where: src/dnd/DragEngine/engine.ts:195 (tryBegin)
- scenario: Drag a tab from a stack without tearSize over its floating ancestor, resize the host's split so the stack is wider, then release over the ancestor. The window floats at the old body size. Even a release that remeasures the target reads the cached original source size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: the source size cache lasts for the whole drag
- confidence: sure

## Removing a ceding registration leaves a stale split hover
- where: src/dnd/DragEngine/engine.ts:111 (addDropTarget)
- scenario: Register a nested stack, then layer a callback on it that cedes its body to an outer splitter. Hover the body so the outer split is armed. Dispose only the ceding layer while the cursor stays still. The nested stack's remaining layer now claims the cursor, but the displayed split stays armed until another pointer sample, and pointerup can commit a different intent from the one displayed.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: removal resamples only when its ID equals the winner of the previous hit test
- confidence: sure

## A layered target can regain hit area outside its scroll viewport
- where: src/dnd/DragController.ts:215 (registerDropTarget)
- scenario: Register an oversized content element with a scroll wrapper, then add a policy-only registration for the same ID on a different element inside that wrapper. The new layer inherits edge scrolling but its hit bounds ignore the inherited scroller because clipping looks for a registration with the exact same element. Drag over the portion clipped by the wrapper and the invisible target can still win and take the drop.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: clipping and edge scrolling resolve different registration layers
- confidence: sure

## A natural-size teardown can remove another registration
- where: src/dnd/DragController.ts:195 (registerNaturalSizeReader)
- scenario: Register a shared reader for a parent, register a replacement using the same callback, and call the first teardown from two cleanup paths. Its second invocation removes the replacement, so a content-sized source loses its measurement when a floating strategy checks the drop.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: teardown identifies a callback instead of its registration
- confidence: sure

## The cursorless acceptance query drops a configured tear size
- where: src/dnd/DragEngine/commit/tear.ts:39 (tearInputAt)
- scenario: A tab without preferredSize sits in a tear-enabled stack with tearSize set, below floatingStrategy(stripStrategy). The host asks collapseDrag().accepts for the floating ancestor before sampling a cursor. The early return drops tearSize, so floatingStrategy.canAccept sees a 0×0 incoming item and says no. The same tab hovering that ancestor is accepted with the configured size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: cursorless fallback skips size projection along with geometry
- confidence: sure

## A measured tab cannot tear when its source stack has no registered bounds
- where: src/dnd/DragEngine/accept/prospective.ts:49 (prospectiveItems)
- scenario: A headless host registers its floatingStrategy(stripStrategy) ancestor as a target and supplies naturalSizeOf for a tab using hints.sizing. Its source stack exposes no drop target and specifies no tearSize. The projection suppresses the tab's measurement, so floatingStrategy.canAccept rejects it as 0×0 even though the host has a usable size. An ordinary incoming floating item gets the same measurement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: natural size is discarded on every tear without a fallback when no tear size can be derived
- confidence: sure

## Drag kind filtering can use a stale kind at release
- where: src/dnd/DragEngine/accept/check.ts:139 (checkTargetPolicy)
- scenario: With store publish throttling enabled, change the dragged node's kind from panel to a disallowed kind and release before publication. The destination's accepts.kinds still reads the published panel kind while the rest of the acceptance path uses truth, so the disallowed node can be moved in.
- evidence: read
- severity: medium
- fix: src/dnd/acceptsConfig.ts
- size: line
- cause: the kind admission helper reads the published node
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 8 -->
