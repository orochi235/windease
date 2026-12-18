## A move followed by a reorder announces the same final position twice
- where: src/focus/announcer.ts:273 (bindAnnouncer)
- scenario: Move the focused pane into a strip containing two other visible panes, then reorder it from first to last in the same store transaction. The reorder batch announces its final position at transaction.end, then the pending move announces the same position in its new parent on the microtask. The move announcement already describes the committed destination and position, so the user should hear it once.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: independent move and reorder batching
- confidence: sure

## Directional navigation lets a host-excluded source veto geometric navigation
- where: src/focus/resolve.ts:144 (builtinResolve)
- scenario: Focus a visible pane, then have its ContainerHost includeChild filter exclude it while leaving its model focus intact. With a retained measurement from a GeometrySource, a custom strategy navigate hook that returns null at the edge of its own items receives a from ID absent from items and can veto an otherwise valid geometric move to another pane. The hook should arbitrate directions from an item it actually arranges.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: line
- cause: missing source membership check
- confidence: sure

## Selecting a page-zero tab can leave a headless pager on page one
- where: src/focus/arrangement.ts:173 (pageStateFor)
- scenario: Run an assigned pageStrategy(stackStrategy) through runStrategyForContainer with caller-owned state { page: 1 } while the store's container state is undefined. Call setActiveChild for a tab on page zero. pageStateFor treats the undefined store state as already on page zero and returns it unchanged. The remembered headless state still matches the unchanged store state, so focus projection continues to show page one despite the tab selection.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/focus/arrangement.ts
- size: function
- cause: page selection compares stored defaults instead of effective renderer state
- confidence: sure

## Focus projection can reject a pane placed by a pointer-sensitive wrapped layout
- where: src/focus/strategy-visibility.ts:409 (shownChildren)
- scenario: Wrap a custom tiled strategy in floatingStrategy. Both its layout and shownChildren pick A when the pointer is in the left half and B otherwise, with A as the no-pointer default. With the pointer in the right half, floating's layout forwards the pointer and places B, but its shownChildren query drops the pointer and returns A. Focus projection intersects the two results and navigation excludes the rendered B. The visibility query needs to agree with the inputs used to place panes.
- evidence: read
- severity: low
- fix: src/layout/floating.ts, src/focus/strategy-visibility.ts
- size: function
- cause: visibility hook and layout receive different inner inputs
- confidence: sure

## Succession projects an unsplit without transferring custom strategy state
- where: src/focus/strategy-visibility.ts:331 (shownChildren)
- scenario: In a custom outer strategy, keep the ID of a single shown child in state and implement renameChild to transfer that selection when the child is replaced. Put the focused pane and a focusable survivor in the selected autoUnsplit group, then unregister the focused pane. The focus projection substitutes the survivor into the row but lays it out with state still selecting the old group ID. It rejects the survivor even though the actual unsplit transfers the state with renameChild and displays it.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/replace-slot.ts
- size: design
- cause: projected promotion skips the strategy slot transfer
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 10 -->
