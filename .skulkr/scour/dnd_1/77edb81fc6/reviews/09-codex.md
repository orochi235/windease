## A full ancestor refuses a drop that would replace its auto-pruned child
- where: src/dnd/DragEngine/accept/prospective.ts:26 (prospectiveItems)
- scenario: A zone with accepts.max set to 1 contains one autoPrune group with one visible pane. Drag that pane directly out into the zone. The projection counts the group and pane together, so the hover rejects it. Moving the pane there removes the emptied group during settlement and leaves exactly one visible child.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: prospective child order omits automatic departure pruning
- confidence: sure

## An insertion that requires docking is accepted from a controlled source but never performs the dock
- where: src/dnd/DragEngine/accept/check.ts:74 (checkAccept)
- scenario: Drag a floating pane with a float placement and size record from a parent with onChildOrderChange into a tear-enabled stack using an ordinary insert. Hover acceptance checks the projected dock cleanup, then commitControlled handles the drop before dockNode runs. The order callback can apply the reparent, but its change describes only order and cell clearing, leaving the float placement, borrowed preferred size, and any old strategy state intact. A dock needs either to be refused for this controlled source or to communicate and perform its cleanup.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: dock preflight checks only the destination for order control
- confidence: sure

## Tear size is frozen even when the stack resizes during the drag
- where: src/dnd/DragEngine/engine.ts:195 (tryBegin)
- scenario: Hover a floating ancestor to arm a tear from a stack without an explicit tearSize. Resize the stack, then release over the same destination. The drop recomputes the landing point from the latest frame but floats the tab at its old body size, because the first hover's size is memoized for the gesture. The drop should use the body size at release.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: drag-lifetime cache of mutable layout geometry
- confidence: sure

## Nested cancellation can publish the replacement drag state twice
- where: src/dnd/DragEngine/engine.ts:359 (emit)
- scenario: A subscriber cancels on the first hover, as exercised by the release-sample test. A later subscriber receives null from the nested cancellation and again when the original emission resumes, because the original loop reads this.active again. Likewise, starting a replacement drag from an end subscriber delivers its start twice to later subscribers. Subsequent listeners should receive the replacement emission once.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: the notification loop continues after a nested state publication
- confidence: sure

## Docking can move a pane before a resize lock makes its cleanup throw
- where: src/dnd/DragEngine/commit/drop.ts:104 (commitDrop)
- scenario: Give a pane a fixed placement size, tear it out, then drop it back into a tear-enabled stack. A node.moved listener applies the stack's resize lock to incoming panes with store.setLock. Dock preflight sees the pane unlocked, moveNode emits node.moved and the listener locks it, then the dock's patchPlacement tries to restore its recorded size and throws. The catch ends the drag with the pane already reparented and the float cleanup still pending. The move and its validated cleanup need to be applied together.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: validated placement cleanup is applied through a fresh lock check after the move event
- confidence: sure

## Acceptance omits existing panes' measured content sizes
- where: src/dnd/DragEngine/accept/prospective.ts:46 (prospectiveItems)
- scenario: A Container with content-sized panes uses acceptPolicy to reject drops when the prospective sum of natural widths exceeds a width budget. Two existing panes measure 100 pixels each and the incoming pane measures 100 pixels. The callback sees only the incoming measurement and can admit the drop under a 250-pixel limit. useContainerLayout has registered the incumbent measurements too, and the prospective list should include them.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: natural-size lookup runs only for the drag source
- confidence: sure

## Tear acceptance supplies the old state to the destination strategy
- where: src/dnd/DragEngine/accept/check.ts:69 (checkAccept)
- scenario: A custom floating strategy follows floatingStrategy by writing positions to container state, and its canAccept checks the proposed position against a reserved region. The float hook computes the new state with the landing position, but acceptance receives only projected placement and passes the current state to canAccept. Its decision can allow an illegal position or reject a valid one.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: float projection discards the strategy's returned state
- confidence: sure

## Mutating a published cell hover changes the armed drop
- where: src/dnd/DragEngine/hover.ts:48 (withHover)
- scenario: A drag-state subscriber passes the mutable hover.intent.cell object to a view model that increments the coordinates for a one-based grid label. If the release sample publishes a new hover before the next frame, that edit changes the candidate held by Gesture. A grid with room for both cells can accept and commit the edited cell even though the resolver picked the original one. Published drag state and the armed candidate need independent ownership.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/hover.ts
- size: function
- cause: the public hover shares its mutable intent with the armed candidate
- confidence: sure

## Replacing a target during the release notification can commit its retired intent
- where: src/dnd/DragEngine/engine.ts:315 (drop)
- scenario: With the controller's deferred scheduler, a subscriber unregisters the hovered target when the final pointer sample arrives and registers the same node ID with a different insertion resolver. Both registration changes defer resampling. The release only checks that the ID exists and rechecks acceptance of the old armed candidate, so it can commit the old index and discard the queued sample during teardown. The old registration's intent needs invalidating before commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release validates target identity by node ID after publishing the sampled candidate
- confidence: sure

## Disposing one natural size reader twice can remove a separate registration
- where: src/dnd/DragController.ts:200 (registerNaturalSizeReader)
- scenario: A host registers a shared size getter twice for the same parent while overlapping registrations are active. After disposing the first registration, a second call to its disposer removes the still-live registration because both entries are the same function. Later capacity checks lose the intended natural size measurement. Cleanup should identify the registration it owns, as the target registry does.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: the callback is used as registration identity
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

<!-- done: 10 findings, files read: 8 -->
