## Move announcements count siblings the geometry binding withholds
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: Move focused Editor into a custom layout that places Editor and Search but withholds a third visible child. The host supplies geometry and the strategy has no optional shownChildren query. The announcement counts all three children, even though only two are placed. A reorder in the same layout consults the geometry and counts two.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move ordinal drops placement geometry
- confidence: sure

## A queued move can announce an unchanged final location
- where: src/focus/announcer.ts:80 (bindAnnouncer)
- scenario: Move focused Editor from Main to Sidebar and back to its original position in Main in one synchronous transaction. The queued set retains only Editor's ID, so it announces “Editor moved to Main” after the transaction even though its final location is unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued moves discard their starting location
- confidence: sure

## Unsubscribing inside a move announcement leaves the rest of the batch active
- where: src/focus/announcer.ts:85 (bindAnnouncer)
- scenario: Move focused Editor into a group and then move the group in the same turn. Both IDs enter the queue. A host whose announce callback unsubscribes after the first message still receives the second because clearing moved cannot cancel entries already copied into ready.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued batch lacks a cancellation check
- confidence: sure

## Reorder announcements combine the new order with old placement geometry
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: A strip capped at two panes starts in order [Editor, Search, Logs], with Editor focused. Move Logs to the front. The strategy projection says [Logs, Editor], but the synchronous reorder listener reads the binding's old geometry, where Logs is unplaced. It announces Editor at position 1 of 1 instead of position 2 of 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-reorder projection filtered by pre-reorder geometry
- confidence: sure

## Strategy navigation can stop at a sibling already hidden in the store
- where: src/focus/resolve.ts:117 (builtinResolve)
- scenario: In a throttled row [Editor, Search, Logs], hide Search while its published lifecycle is still visible. A strategy that declines a direction when the immediately following item is Search receives Search in items and returns null. The resolver treats that refusal as final, so Right stays on Editor even though the same strategy would choose Logs if given the live eligible children. The geometric path already excludes Search.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy input retains departed children
- confidence: sure

## A pending hide keeps a recursive pane out of the navigation ring
- where: src/focus/navigable.ts:50 (navigableLeaves)
- scenario: A visible, focusable Sidebar contains one visible child. Hide the child with lifecycle dwell enabled while Sidebar still has a usable open rect. The published child makes Sidebar take the branch-only path, but the truth-based check then rejects that child. As a result neither is in the ring until publication, even though sibling navigation can already target Sidebar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: branch detection and leaf eligibility read different lifecycle states
- confidence: sure

## Focus succession projects tab visibility before removal settles pinned slots
- where: src/focus/successor.ts:86 (chooseSuccessor)
- scenario: A stack with no explicit activeId has child order [Editor, Search, Logs], with Search pinned at index 1 and Editor shown and focused. Close Editor. Succession projects [Search, Logs] and focuses Search. Unregister then preserves Search's pin at index 1, giving [Logs, Search], so the stack displays Logs and leaves focus on the withheld tab.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/lifecycle.ts, src/store/focus/focus.ts
- size: design
- cause: departure projection omits pin settlement
- confidence: sure

## Focus succession treats unknown strategy visibility as permission to focus
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: With a hosted one-cell grid [Editor, Search, Logs], Logs owns the only cell explicitly and the other panes flow into any remaining capacity. Focus Editor before shrinking the grid and then close it after the resize. The grid has no shownChildren query, so Search passes validation and takes focus although the one-cell layout still withholds it and shows Logs.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: missing layout fallback for unknown visibility
- confidence: sure

## A failed move announcement escapes the store's listener error handling
- where: src/focus/announcer.ts:95 (bindAnnouncer)
- scenario: A host adapter throws when its announcement surface has been disposed while a move is pending. A reorder or departure announcement runs inside the store emitter, which logs listener errors and continues. The queued move invokes the same adapter outside the emitter, so the exception escapes the microtask and any remaining moves in the batch go unannounced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deferred adapter call lacks error isolation
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 9 findings, files read: 7 -->
