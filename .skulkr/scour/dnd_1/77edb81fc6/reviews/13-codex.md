## A hover sample can continue after a target callback replaces or ends its drag
- where: src/dnd/DragEngine/engine.ts:255 (sample)
- scenario: A host's getDropIntent callback cancels the drag and a subscriber starts a replacement. sample then calls offer, which retrieves the replacement gesture and invokes its acceptance policy with the previous drag's candidate. If a bounds callback cancels during the second hit test after auto-scroll and still returns a hit, the old sample instead reads draggingId from null. Both callback boundaries should stop samples whose gesture has ended.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: missing gesture identity check after host callback
- confidence: sure

## A dock can leave a controlled source with stale floating state
- where: src/dnd/DragEngine/accept/check.ts:79 (checkAccept)
- scenario: A floating pane in a Container with onChildOrderChange is dragged onto the body of an uncontrolled tear-enabled stack. This resolves as an ordinary insert, so the controlled-source check is skipped. Hover projects removal of the float keys and restoration of the pane's prior size, but commitControlled intercepts the move and only emits an order change. Applying that order as documented leaves the old floating placement and size record on the tab and skips release of the source strategy state. The engine should refuse this dock as it does other specialized drops from controlled sources, or carry its full effects in the controlled change.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: an insert that docks bypasses the controlled-source gate
- confidence: sure

## Docking onto an existing tab can commit after that tab leaves the destination
- where: src/dnd/DragEngine/commit/drop.ts:54 (commitDrop)
- scenario: Drop a floating pane onto a tab in a tear-enabled stack. A synchronous transaction.begin listener moves the onto-tab to a different stack and leaves the original stack alive with other tabs. The dock still moves the pane into the original stack and activates it. The regular stackNodes path checks that the onto-tab still belongs to the resolved stack before moving anything.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: function
- cause: the direct dock bypasses the existing stack destination revalidation
- confidence: sure

## A nested drop target can claim points where an outer scroller clips it
- where: src/dnd/DragController.ts:84 (targetBounds)
- scenario: A scrollable container holds a nested drop-enabled stack that is partly scrolled out of view. Its own target registration has no scroller, or supplies the stack's own scroller. A pointer on a visible sibling or outside the outer viewport can fall inside the stack's unclipped client rect. The deeper stack can claim the drop even though it is invisible at that point. Hit bounds should account for the enclosing clip as well.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: hit bounds intersect only the target's registered scroll viewport
- confidence: sure

## A wrap onto a hidden child can exceed the destination's visible-child limit
- where: src/dnd/DragEngine/accept/prospective.ts:64 (prospectiveItems)
- scenario: A target already at accepts.max has a hidden tab in its child order. A typed host resolver returns a stack or split intent for that child, such as a drop onto an always-visible tab button. The projection skips the hidden child and the drop passes the limit, but the store creates a visible group in its slot. Capacity should count that visible group.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: wrapper placeholder uses the onto-node's lifecycle
- confidence: sure

## A same-parent wrap shows acceptance policies the wrong order around a pin
- where: src/dnd/DragEngine/accept/prospective.ts:30 (prospectiveItems)
- scenario: Start with [source, onto, pinned, tail], with pinned holding slot 2. Split source onto onto. The projection gives the policy [onto, pinned, tail], treating onto as the new wrapper, with pinned in slot 1. The store can still honor slot 2 after the wrap and ends with [wrapper, tail, pinned]. An order-sensitive policy can reject a valid split or accept one it meant to reject.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: source is removed before the length comparison that triggers pin settlement
- confidence: sure

## Acceptance can scan an arbitrarily large source list for a tiny target
- where: src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems)
- scenario: Drag from a parented gallery with thousands of children into a one-item target whose strategy implements canAccept. Every pointer sample calls projectDeparture, which copies and filters the gallery's entire child order even when the gallery has neither autoPrune nor autoUnsplit. The acceptance path should do work proportional to the target's items and stop inspecting a source branch as soon as it cannot coalesce.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: unconditional source-child scan during prospective acceptance
- confidence: sure

## Tear sizing omits measured content from the stack layout it reruns
- where: src/dnd/DragEngine/commit/tear.ts:116 (tearSizeReader)
- scenario: Register a custom stack strategy whose body extent follows the active tab's measured content. Give that tab content sizing and no tearSize. The on-screen layout receives item.natural, but tearSizeReader calls the strategy with bare nodeToLayoutItem output. If the strategy returns a positive fallback body size, that wrong size wins and the later natural fallback is never reached. Measurements can also change without invalidating the tear layout cache.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear layout and its cache omit natural measurements
- confidence: sure

## A tear commits using the old floating strategy after the destination changes strategy
- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: Release a tab over its desktop ancestor. A synchronous transaction.begin listener changes that ancestor from desktop to strip. floatNode checks that the ancestor is still a container and calls the desktop float hook it was passed, then writes desktop placement and moves the tab into the strip. The destination no longer qualifies for a tear, so the operation should stop before writing.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: the selected float strategy is retained across transaction.begin without revalidating tear eligibility
- confidence: sure

## Reusing a source ID during a drag lets release move the replacement node
- where: src/dnd/DragEngine/engine.ts:176 (tryBegin)
- scenario: Start dragging a pane, then let external state unregister it and register a new pane with the same application ID before release. The engine rereads membership and locks by ID and can move the new pane even though the user picked up the destroyed pane. An in-flight drag should end when its original source instance disappears.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: drag ownership tracks only the reusable node ID
- confidence: sure

## A drop can rewrite a controlled ancestor's order without notifying its owner
- where: src/dnd/DragEngine/accept/check.ts:34 (checkAccept)
- scenario: A controlled container lists an uncontrolled autoPrune group with one pane. Drop that pane into an uncontrolled destination. Neither immediate endpoint has an order control, so the move writes directly to the store and auto-prunes the group out of the controlled ancestor. That ancestor receives no proposed order even though its declared child list just changed. A drop must account for controlled orders affected by automatic cleanup, as it does for the two immediate endpoints.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/drop-departure.ts
- size: design
- cause: the order-control gate checks only the direct endpoints
- confidence: sure

## A missing frame can be treated as measured geometry during a tear
- where: src/dnd/DragEngine/commit/tear.ts:69 (layoutFrame)
- scenario: A headless host provides a clipped bounds rectangle while its explicit frame callback returns null until layout is measured. A tear proceeds and uses the clipped rectangle's origin and size, placing the pane too near the edge when the actual frame starts earlier. The bounds fallback is for targets without a frame callback. An explicit null should keep the frame unavailable until the host supplies it.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: line
- cause: nullish fallback conflates missing frame callback with missing measurement
- confidence: likely

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 12 findings, files read: 8 -->
