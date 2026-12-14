## A split observer can remove a required node after the split has started writing
- where: src/store/store.ts:596 (Store.split)
- scenario: In a strip, split a panel on the matching axis into two new siblings. A synchronous node.registered listener selects a single-instance panel by unregistering the second new sibling as soon as it appears. The split then uses both supplied ids to set child order or show the new panels, throws, and leaves the first new sibling registered. A structural listener should be prevented from invalidating the in-progress split, as it is during a move.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: structural guard checks entry without covering the composite operation
- confidence: sure

## The focused root can disagree with the published focused node
- where: src/store/store.ts:187 (Store.getRoot)
- scenario: With dwell on focus, move focus from a panel in one workspace root to a panel in another and remove the old panel before publication. While focusedId still names the old panel, getRoot follows the truth map and returns undefined. The FocusedRoot subscription in src/react/stories/Workspace.stories.tsx combines these two selectors, so it can report no root while the published focused panel still exists. Resolving the published panel's root requires traversing the published tree.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/store/reads.ts
- size: design
- cause: a published focus selector and the root selector read different tree views
- confidence: likely

## Flushing from a completed turn's hint event can still return the previous angle
- where: src/store/turn.ts:94 (commitTurn)
- scenario: On a throttled store, let a 90-degree animation's intermediate 45-degree frame publish before the last tick. A node.hintsChanged listener calls flushNow and then reads getNode to synchronize another view. The final tick has already written 90 in truth but has yet to mark the node dirty, so flushNow returns with 45 still published. The same synchronization works for a direct hint write.
- evidence: read
- severity: medium
- fix: src/store/turn.ts, src/throttle/publisher/mark.ts
- size: design
- cause: commit observers run before the publisher records the write
- confidence: sure

## Stacking onto an unpinned grid child drops its explicit cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: In a grid with free cells ahead of an unpinned pane explicitly placed at column 2, stack a pane from another parent onto it. The wrapper copies the target's cell at registration. Moving the wrapper from the tail into the target's child-order slot then clears that cell, and the grid can auto-place the stack at column 0. The corresponding split preserves the copied cell, as does the pinned stacking path.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: the wrapper is reordered through the path that clears cell placement
- confidence: sure

## An end-edge split puts a pinned descendant on the start edge
- where: src/store/wrap.ts:280 (moveIntoWrapper)
- scenario: Pin a child at slot 0 inside an ordinary nested container, then call splitInto with the child as source, its container as the target, and edge set to end. The child must move first to avoid a cycle. Its pin carries into the new wrapper, so inserting the old container at 0 is routed to slot 1. The later unpin leaves the order as source then target, although the requested order is target then source.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: an inherited source pin is cleared after the insertion it obstructs
- confidence: sure

## A wrapper registration observer can lock a pane and strand the new wrapper
- where: src/store/wrap.ts:232 (splitInto)
- scenario: A host listens for new group registration and locks the target pane's move axis while configuring that group. splitInto has already passed preflight and registered the strip. Its later moveNode sees the new lock and throws, leaving the visible wrapper and, for edge start with an unrelated source, the source already inside it. stackNodes has the same gap when it creates a new stack. The composite operation needs to complete under the permissions it validated or reject before creating anything.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/move/move-node.ts
- size: design
- cause: synchronous observers can invalidate a lock preflight before guarded writes
- confidence: sure

## An instant turn with no predecessor can overwrite a newer turn started by its begin listener
- where: src/store/turn.ts:28 (turnTo)
- scenario: Ask for an instant 90-degree turn from rest. A transaction.begin listener redirects it to an animated 45-degree turn. The first call then invokes setHints, which cancels the newly registered animation and sets 90. An instant turn interrupting an existing animation already respects the listener's replacement through commitTurn's identity check.
- evidence: read
- severity: low
- fix: src/store/turn.ts
- size: function
- cause: the no-predecessor path does not revalidate after transaction.begin
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 3 -->
