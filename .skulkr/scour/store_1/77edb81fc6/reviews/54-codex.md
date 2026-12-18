## Desktop raise counts icons as windows when checking which pane is on top
- where: src/store/focus/focus.ts:134 (raisedRank)
- scenario: In a desktop with an inner icon layout, put a visible icon after the only visible window in childOrder and leave both ranks unset. Raising the window writes rank 1 even though the desktop already paints it above the icon. Raising the icon can also write rank without changing its depth in an inner grid. The redundant writes emit placement changes and can enter history.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: peer selection ignores the desktop's icon/window partition
- confidence: sure

## A desktop window that cannot be placed still causes a redundant raise
- where: src/store/focus/focus.ts:142 (raisedRank)
- scenario: Show desktop windows A and B in that order. Give A a preferred size and give B no fixed, preferred, or measured size. Desktop layout withholds B, but store.raise(A) changes placement.rank and emits node.placementChanged because B is last in the lifecycle-visible order. A is already the only window that paints.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: lifecycle visibility substitutes for renderer eligibility
- confidence: sure

## Selecting a tab on another page switches away from the current tab without showing the requested one
- where: src/store/container.ts:203 (setActiveChild)
- scenario: In an assigned pageStrategy(stackStrategy) with A and B on page 0 and C on page 1, show page 0 with B selected. Call store.setActiveChild for C. The operation accepts the off-page tab and sets the shared inner activeId to C, but leaves the pager on page 0, so the stack falls back to A. Store.setActiveChild promises to show the requested child.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: design
- cause: tab selection updates inner config without coordinating the owning pager
- confidence: sure

## Raising a paged desktop window can leave it behind the front window
- where: src/store/focus/focus.ts:113 (raiseRankMode)
- scenario: Render pageStrategy(desktopStrategy()) with two overlapping windows A and B on the current page. Give front window A rank 1 using the desktop Depth control, then call store.raise(B). The resolved strategy name is page(desktop), so the store moves B to the end of childOrder and leaves its rank at 0. The inner desktop still paints B behind A. A desktop raise should bring B forward and preserve childOrder.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: design
- cause: desktop rank mode is detected from the outer strategy name
- confidence: sure

## Focus succession reorders a pane that is already last among the survivors
- where: src/store/focus/focus.ts:184 (raiseIn)
- scenario: In a placed strip with raise set to focus, show A then B and focus B. Unregister B. Focus succession chooses A, and the structural raise moves A from slot 0 to slot 1 before B is removed. After commit A is still at slot 0, but observers receive a node.reordered for A with a destination it never occupies in the committed layout. A was already foremost in the projected order.
- evidence: read
- severity: low
- size: function
- cause: structural raises calculate the destination from the order that still contains the departing slot
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 5 findings, files read: 8 -->
