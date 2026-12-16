## Moving a sibling across containers silently changes the focused pane's position
- where: src/focus/announcer.ts:114 (bindAnnouncer)
- scenario: Focus Editor in the visible strip [Logs, Editor, Search], then move Logs to another strip → Editor changes from position 2 of 3 to 1 of 2, but the move listener returns because Logs does not contain focus. Moving Logs across Editor within the strip already announces Editor's changed position.
- evidence: read
- severity: medium
- size: function
- cause: the move listener checks only the moved subtree and ignores changes to the focused sibling's ordinal
- confidence: sure

## Showing a destination peer after a move undercounts the announced position
- where: src/focus/announcer.ts:141 (bindAnnouncer)
- scenario: Sidebar contains a hidden Search pane followed by visible Logs. In one transaction, move focused Editor to the end of Sidebar and then show Search. At the deferred announcement, Logs has a rect but Search has no rect yet → the announcement says position 2 of 2 instead of 3 of 3. Showing Search before moving Editor in the same transaction counts it.
- evidence: read
- severity: medium
- size: function
- cause: the snapshot of newly shown peers stops at the move event, while the projected order is read after the batch
- confidence: sure

## Rectangle-only navigation can enter an inactive page
- where: src/focus/navigable.ts:37 (isOpenPane)
- scenario: A canvas host attaches an assigned pager and supplies a rectangle-only GeometrySource using its last drawn frame. Change the page and ask for navigation before the next draw → the previously drawn child still has a usable rectangle, and the resolver accepts it despite the attached pager withholding it. Under the same conditions a stack checks its strategy and excludes its inactive tab.
- evidence: read
- severity: medium
- size: function
- cause: the fallback layout visibility check for unknown placement is restricted to stacks
- confidence: sure

## Succession rejects a strip pane that navigation treats as open during the same drag
- where: src/focus/strategy-visibility.ts:244 (shownChildren)
- scenario: In a measured strip [Editor, Empty, Search], give Empty focus capability and an empty container, and use collapse({ to: 0, dragTo: 120 }). Start a drag accepted by Empty, focus Editor, then hide Editor → the strip gives Empty a usable rect marked collapsed, so succession skips it and picks Search. Keyboard navigation explicitly treats that same drag-open pane as reachable.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: design
- cause: succession filters the collapsed flag without accounting for the drag-open exception
- confidence: sure

## Direct successor queries ignore a visible stack tab's hide fallback
- where: src/focus/strategy-visibility.ts:195 (shownChildren)
- scenario: A host uses chooseSuccessor(store, editor) before hiding the active Editor in a stack ordered [Logs, Editor, Search] with fallback set to next → the query omits Editor from layout but leaves its activeId in place, and the stack displays its first item, Logs. Calling hideNode selects Search. The corresponding pre-unregister query with removeSlot enabled projects the fallback.
- evidence: read
- severity: medium
- size: line
- cause: stack fallback projection is gated on removal of the structural slot
- confidence: sure

## A headless assigned pager gives focus to a pane on another page
- where: src/focus/strategy-visibility.ts:97 (fallbackStrategies)
- scenario: Set up an assigned pager under the page strategy ID, lay it out with runStrategyForContainer and pageStrategy(stripStrategy), and have Editor and Logs on page 0 with Search between them in childOrder on page 1. Hide focused Editor → succession treats Search as shown and focuses it. The headless pager can determine the current page without measurements.
- evidence: read
- severity: medium
- size: design
- cause: headless focus projection has no way to resolve the pager supplied to direct layout
- confidence: sure

## Announcements describe reorders inside a zero-size flow branch
- where: src/focus/announcer.ts:50 (shownBranch)
- scenario: A measured, clipped flow root shrinks to zero width while Editor retains model focus. Its children still have positive CSS widths and the geometry adapter reports the root's zero-width rect. Reorder Editor inside the root → the announcer speaks a visible position even though navigation excludes the entire branch due to the root's extent.
- evidence: read
- severity: low
- size: function
- cause: ancestor geometry checks placement and collapse flags but ignores measured extent
- confidence: sure

## Direct successor queries omit the hidden slot from the projected layout
- where: src/focus/strategy-visibility.ts:165 (shownChildren)
- scenario: Attach a strategy that places a pane only when the preceding pane leaves a hidden slot, as in the hidden-slot strategy in src/focus/successor.test.ts. Call chooseSuccessor(store, primary) while primary is visible → the projection discards primary as an item and supplies no hidden slot, so the candidate is withheld. Calling hideNode(primary) creates the hidden slot and selects that candidate.
- evidence: read
- severity: medium
- size: line
- cause: hidden slots use the current lifecycle alone even when projecting a prospective hide
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 9 -->
