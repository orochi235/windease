## Move announcements count unplaced siblings even when the host supplies geometry
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: A host supplies stable geometry for the destination after moving focused Editor into a grid. The destination order is [Search, Editor], but Search has no rect because its assigned cell is outside the capped grid. The move says "position 2 of 2" even though Editor is the only placed pane. Reordering uses the supplied geometry and would exclude Search.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/useGeometrySource.ts
- size: design
- cause: move path drops geometry instead of reconciling it with the destination layout
- confidence: sure

## A reorder can suppress a real position change by reusing the pre-reorder placement
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: A React grid with maxItems 2 shows A and B from order [A, B, C], with A focused. Reorder C to the front. The new grid shows C and A, so A moved to position 2 of 2. The synchronous reorder listener still sees geometry for A and B, and the grid has no shownChildren query. Both filtered orders read [A, B] and the announcement is lost.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: one geometry snapshot serves both sides of a reorder
- confidence: sure

## A withheld child can remove its otherwise navigable parent from the focus ring
- where: src/focus/navigable.ts:50 (navigableLeaves)
- scenario: A visible focusable recursive panel has one visible child assigned to page 2 while page 1 is shown. The host reports a usable rect for the panel and marks the child unplaced. The child counts toward children.length but is then pruned when visited, and the parent is skipped too. F6 and geometric navigation cannot reach the panel, although it has no rendered child and can take focus.
- evidence: read
- severity: medium
- size: function
- cause: leaf classification precedes placement filtering
- confidence: sure

## A strategy can hijack navigation to a pane outside its container
- where: src/focus/resolve.ts:138 (builtinResolve)
- scenario: A custom strategy with a cached Right-neighbor id returns B after B has been moved from its row to a second root. B is visible and measured there. The resolver accepts B without checking whether it is one of the items passed to the strategy, even though the strategy hook is scoped to its container. If C is now the nearest pane to the right, navigation still jumps to B instead of falling through to C.
- evidence: read
- severity: medium
- size: line
- cause: strategy answers use the same global validation as store policy answers
- confidence: sure

## Throttled navigation can accept a policy target through stale ancestry
- where: src/focus/resolve.ts:83 (acceptsOverride)
- scenario: A pane D moves from an open row into a visible group whose entire box is withheld by its parent's layout. While the throttle holds publication of the move, the host still has D's old usable rect and reports the destination group as unplaced. The navigation policy returns D. Truth-based focusability accepts D's visible lifecycle, but the ancestor geometry check follows the old published row and accepts the target. It should reject D, whose current ancestor is unplaced.
- evidence: read
- severity: medium
- size: function
- cause: validation mixes truth eligibility with published ancestry
- confidence: sure

## Focus succession can choose a grid pane that remains unplaced after the departure
- where: src/focus/successor.ts:47 (isShownSuccessor)
- scenario: A hosted one-row grid has focused Editor, Archive assigned to a cell outside that row, and Preview in a valid cell. Hide Editor. Archive is the next lifecycle-visible sibling but remains unplaced. The grid has no shownChildren query, so succession picks Archive and the DOM cannot present it. It should skip Archive and focus Preview.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout/grid/strategy.ts
- size: design
- cause: unknown strategy visibility is treated as a confirmed placement
- confidence: sure

## Succession can put focus on a pane the strip renders as a collapsed rail
- where: src/focus/successor.ts:47 (isShownSuccessor)
- scenario: A strip contains focused Editor, an empty focusable Sidebar held at 24px by collapse({ to: 24 }), and open Preview. Hiding Editor focuses Sidebar because strip shownChildren includes collapses of at least one pixel. Strip layout marks Sidebar collapsed, and navigation rejects that same pane when the host reports the flag. Preview is the next pane eligible by the host's navigation rules.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: strip successor visibility counts rails the host reports as closed
- confidence: sure

## Unsubscribing inside a deferred announcement does not stop the rest of its batch
- where: src/focus/announcer.ts:86 (bindAnnouncer)
- scenario: A transaction moves the focused pane into Group and then moves Group into another root. Both moves queue announcements. The adapter's first announce callback unbinds and tears down its output. The queued loop already copied both ids and calls the adapter again for Group. The unsubscribe should stop that second call.
- evidence: read
- severity: low
- size: function
- cause: teardown clears the pending set but cannot invalidate the drained batch
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 7 -->
