## A stack wrapper loses the target's explicit grid cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: In a grid, register an unpinned target at an explicit cell, then stack a pane from a different container onto that target. The new wrapper copies the cell, but moving it from its appended index into the target's index clears the cell. The stack is then auto-placed instead of inheriting the target's grid slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ordinary reorder clears replacement placement
- confidence: sure

## A pinned descendant lands on the wrong side of an edge split
- where: src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Pin a pane inside a regular group, then call splitInto(pane, group, { id, axis: 'x', edge: 'end' }). The descendant moves first so the group stays in its original parent until the second move. Its carried pin clamps to slot 0 in the empty wrapper, blocking the group's subsequent insertion at slot 0. The later unpin leaves [pane, group], although the requested order is [group, pane].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old pin participates in inner insertion
- confidence: sure

## A newly created stack selects the target tab after a descendant drop
- where: src/store/wrap.ts:173 (stackNodes)
- scenario: Stack a pane onto the regular group that contains it, with config { show: 'dropped' }. The wrapper starts with activeId set to the pane. The descendant-first move takes the pane out before moving the group, and the group's arrival overwrites activeId through showArrival. The tab the user just dragged is hidden behind the group tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill order overrides the initial active tab
- confidence: sure

## A begin listener can make wrapper creation fail after it writes
- where: src/store/wrap.ts:163 (stackNodes)
- scenario: Put panes A and B in a strip and subscribe to transaction.begin. When stackNodes begins, have the listener set lock.move on A. The preflight already ran, so the operation creates and shows the wrapper, moves B into it, then throws moving A. splitInto has the same gap at its transaction entry. A lock refusal should leave no wrapper and should leave both panes in their original positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper preflight precedes the synchronous begin event
- confidence: sure

## A wrapper registration listener can leave a half-built group
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: Subscribe to node.registered to lock a newly created group's parent against arrangement. When stackNodes registers the new group around an unpinned target, the listener runs before the initial reorder. The reorder throws, leaving a visible empty group behind. splitInto has the same gap at its initial reorder. The composite operation needs to handle observer writes without exposing a partially applied failure.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: design
- cause: synchronous observers can invalidate wrap permissions after registration
- confidence: sure

## A turn completion listener cannot flush the final angle
- where: src/store/turn.ts:96 (commitTurn)
- scenario: With throttle enabled, advance a turn to its midpoint and flush it. In the final node.hintsChanged listener, call flushNow() and read getNode(id). The final angle has been written to truth, but its dirty mark happens after the listener returns. The synchronous flush still exposes the midpoint even though the completion event already reports the final value.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: completion event precedes dirty registration
- confidence: sure

## The documented focused-root lookup mixes published focus with live ancestry
- where: src/store/store.ts:187 (getRoot)
- scenario: Use the README's focusedRoot expression for a dock in a throttled workspace with notifyMs, flush an initially focused panel in the dock, then move that panel to main and evaluate the expression before publication. focusedId and getNode(panelId) still describe the published workspace, but getRoot follows the truth parent and places the dock beside main before the move is visible. A focused-root lookup for the rendered workspace should use one view throughout.
- evidence: read
- severity: low
- fix: README.md, src/react/stories/Workspace.stories.tsx
- size: function
- cause: published focus combined with truth-only ancestor lookup
- confidence: sure

## An immediate turn can cancel a newer turn requested by its begin listener
- where: src/store/turn.ts:28 (turnTo)
- scenario: With no pending turn, call turnTo(card, 90). In the synchronous turn transaction.begin listener, request turnTo(card, 180, { ms: 100 }). The new turn is registered and announces turn.started, but the outer call then runs setHints for 90 and deletes the new pending turn. Later ticks never reach 180. The completion path for an already pending turn checks its identity and preserves such a replacement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: immediate commit does not check for a replacement turn
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 3 -->
