## A hide undone within a committed transaction is still spoken as a departure
- where: src/focus/announcer.ts:189 (bindAnnouncer)
- scenario: With Editor focused, a host runs hideNode(Editor), showNode(Editor), and focusNode(Editor) in a single transact while reconciling its layout. Editor remains visible and focused at commit, but the queued focus.successor still makes the adapter say “Editor hidden.” The intermediate departure should be silent when the committed transaction restores the same pane and focus.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/focus/succession.ts
- size: design
- cause: departure narration checks final focus only for the empty-state suffix
- confidence: sure

## A focused move outside the host focus scope is announced anyway
- where: src/focus/announcer.ts:224 (bindAnnouncer)
- scenario: A host with two visible zones limits focus to its active zone through GeometrySource.isInFocusScope. Move the focused Editor from that zone into the other visible zone while leaving model focus on Editor. The scope check drops Editor from the position count, but the adapter still announces “Editor moved to Other Zone” from outside the host's focus scope. The announcement should respect the same scope that excludes the pane from focus navigation.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: move narration checks geometric visibility but omits focus scope
- confidence: likely

## Selecting a flowed tab can turn to the wrong page under a top bar
- where: src/focus/arrangement.ts:438 (arrangementOf.pageStateFor)
- scenario: Put a stack-based strategy inside a flowed pager with a 32px top bar. The inner strategy uses its layout pointer to reserve room for a drawer near the top of the body, so fewer tabs fit on each page when the pointer is in that band. With the pointer at y=40 in the host, the real pager paginates with body-local y=8, while setActiveChild paginates with y=40. Selecting an off-page tab can set a page index that leaves the newly active tab invisible.
- evidence: read
- severity: low
- fix: src/focus/arrangement.ts
- size: function
- cause: page selection shrinks the viewport without translating the pointer
- confidence: sure

## One stale pane can reorder unrelated roots in the focus cycle
- where: src/focus/resolve.ts:143 (cycleOrder)
- scenario: Register a bottom zone before a top zone and draw a focusable pane in each. With current geometry, cycleNext from null selects the top pane. Reorder a pane in the bottom zone and resolve again before its measurement updates. One false isCurrent switches the whole tree to a traversal rooted in registration order, so the bottom pane wins even though the roots have not moved. The projection should preserve the spatial order where there is still enough current geometry to establish it.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts, src/focus/navigable.ts
- size: function
- cause: a per-pane currency failure switches the entire ring to tree traversal
- confidence: sure

## Navigation can supply a strategy with resize locks from another drawing
- where: src/focus/resolve.ts:209 (builtinResolve)
- scenario: Mount two hosts for one parent with separate registries. The source host draws a horizontal strip and its navigate hook checks whether a neighbouring group can be resized before transferring focus. That group contains a resize-locked pane in a nested horizontal strip. The default host draws the same parent as a grid. The resolver calls the source strip's hook, but its layoutRow call omits the resolved strategy, so row construction takes the default grid's rules and omits the inherited resize lock. The hook should see the same lock as the source strip's layout.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: line
- cause: the navigation row drops the resolved host strategy and state context
- confidence: sure

## The default wrapper can reject a tab that another mounted view draws
- where: src/focus/arrangement.ts:500 (arrangementOf.includesTab)
- scenario: Mount two hosts for one parent and register the same strategy ID as stackStrategy in one and floatingStrategy(stackStrategy) in the default view. A pane with placement.floating set is a regular tab in the first host and a floater in the default host. Calling store.setActiveChild for that pane considers admission from both hosts, but applies the default floating filter to both, so it silently leaves the old selection in the plain stack. Programmatic selection should accept a tab drawn by any view of that arrangement.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: design
- cause: admissions are per host but wrapper filters come from a single host
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 6 findings, files read: 8 -->
