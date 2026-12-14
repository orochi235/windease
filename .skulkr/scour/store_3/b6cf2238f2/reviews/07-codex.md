## Stacking onto a celled grid pane drops its cell from the replacement
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: A grid contains an unpinned pane at explicit cell { col: 2, row: 1 } followed by another pane. Stack a pane from another parent onto it. The new stack copies the cell at registration, then its reorder from the end to the target's index clears the cell. The grid auto-places the replacement instead of keeping it in the target cell. The pinned stack path and splitInto preserve the copied cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement reorder uses ordinary cell-clearing semantics
- confidence: sure

## A pinned descendant reverses the requested split edge
- where: src/store/wrap.ts:280 (moveIntoWrapper)
- scenario: A container pane T has a child S pinned at index 0, with no automatic coalescing. Call splitInto(S, T, { id, axis: 'x', edge: 'end' }). The helper moves S first to keep T in place, then attempts to insert T at 0. S's carried pin holds slot 0, routing T to 1. The final unpin leaves [S, T] instead of [T, S].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old pin participates in new wrapper ordering
- confidence: sure

## A new stack can select the target instead of the pane just dropped
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: Stack a child S onto its containing pane T with config { show: 'dropped' }, where T can lose S without coalescing. The new stack starts with activeId S, but the helper moves S first and T second. The second arrival selects T, hiding the dropped pane the stack was seeded to show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: internal fill order drives active-tab selection
- confidence: sure

## Locks set at transaction begin can leave a partially built wrapper behind
- where: src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)
- scenario: A transaction.begin observer sets lock.move on the source when a wrap begins, using the same observer pattern as src/store.structural-observers.test.ts. Both wrap paths validate before the observer runs and then register and show the wrapper. The source move subsequently throws LockedError. The wrapper survives, and if the target moved first it stays reparented, despite the refused operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight precedes synchronous transaction begin
- confidence: sure

## A wrap exposes its intermediate topology to synchronous publication
- where: src/store/store.ts:631 (stackNodes), src/store/store.ts:656 (splitInto)
- scenario: A host calls flushNow from node.registered to update layout as soon as a node appears. When a wrap registers its replacement, subscribers see it alongside the old target, with no children. The same flush request during a move is deferred until the operation finishes. A registration listener can also unregister the target at this point, causing the later move to throw and leaving the new wrapper behind.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: structural guard covers individual moves but not the enclosing wrap
- confidence: sure

## The documented focused-root lookup mixes published focus with truth topology
- where: src/store/store.ts:187 (getRoot)
- scenario: Use the README's `store.focusedId ? store.getRoot(store.focusedId) : undefined` to place a dock beside the focused root. On a throttled store, publish focus on a child in root A, then move it to root B before the next publish. The published child and rendered tree still place it under A, but the example returns B immediately. If the focused child is removed during that interval, the example returns undefined while the focused child is still published.
- evidence: read
- severity: medium
- fix: README.md
- size: function
- cause: root selector walks truth while the example reads published focus
- confidence: sure

## A finishing turn is invisible to a synchronous flush in its hint event
- where: src/store/turn.ts:95 (commitTurn)
- scenario: In a throttled store, publish a turn's 45-degree midpoint, then listen for its final node.hintsChanged event and call flushNow to render that change immediately. At the final tick truth contains 90 degrees, but the listener's flush and its subscribers still see 45 because the node has not been marked dirty. The 90-degree record only gets queued after the flush returns.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: commit emits before enrolling the new record for publication
- confidence: sure

## An immediate turn can write its angle to a replacement node
- where: src/store/turn.ts:28 (turnTo)
- scenario: Call turnTo on a card with no running turn. A transaction.begin listener switches the displayed tree and unregisters the card, then registers a different card under the same id. The callback writes the old card's turn into the replacement. If the listener only removes the card, setHints throws. The animated completion path instead checks whether its original pending turn still exists after begin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: immediate commit re-resolves the id after observers run
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 3 -->
