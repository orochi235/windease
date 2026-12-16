## Replacing one visible peer can falsely announce that the focused pane moved
- where: src/focus/announcer.ts:197 (bindAnnouncer)
- scenario: In a one-row, two-column grid with order [Editor, Logs, Preview], focus Editor and reorder Preview ahead of Logs. Editor stays in the first cell and remains position 1 of 2. The announcer says “Editor moved to position 1 of 2” because the other visible pane changed, even though the focused pane's position and the total both stayed the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: peer identity used to detect a change in ordinal
- confidence: sure

## A reorder inside a subpixel branch still generates a position announcement
- where: src/focus/announcer.ts:50 (shownBranch)
- scenario: Focus a pane in a CSS-flow root, then narrow the root's measured width below one pixel while its fixed-width children retain usable rectangles. Reorder the focused pane. Navigation rejects the branch based on the root rectangle, but the announcer accepts it because the root is neither unplaced nor marked collapsed and speaks a position inside an unreachable branch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: branch reachability omits the measured extent check
- confidence: sure

## Navigation can select a grid pane withheld by the current layout
- where: src/focus/navigable.ts:52 (isOpenPane)
- scenario: A host supplies only rectOf, as permitted by GeometrySource, and has published rectangles for A and B in a two-cell grid. Switch the grid to one cell and ask for next from A before the host republishes its rectangles. The attached strategy already withholds B, yet navigation returns B from the old rectangle. The equivalent change in a stack is checked against the current layout when placement is unknown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale rectangles bypass the strategy projection for non-stack panes
- confidence: sure

## Focus succession ignores the departure hook for a replaced group
- where: src/focus/strategy-visibility.ts:214 (shownChildren)
- scenario: Use a stateful parent strategy that lays out its selected child and whose depart hook clears the selection when that child leaves. Select a two-pane autoUnsplit group and close its focused child. The projection replaces the group with its survivor but asks the parent strategy to depart only the inner pane, which was never a direct child. The stale group selection yields no placement, so succession overlooks the survivor even though the real group removal calls depart with the group ID and the resulting layout can show the survivor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected direct-child order and projected strategy state use different departure IDs
- confidence: sure

## Successor selection can pick a pane excluded by the host's child filter
- where: src/focus/strategy-visibility.ts:130 (shownChildren)
- scenario: Attach a column ContainerHost with includeChild excluding a visible sibling, then close the focused pane before the initial viewport measurement arrives. Column has no shownChildren hook, so the projection returns unknown before applying the host's filter. The excluded sibling can take focus ahead of a separate reachable pane and stays excluded when the host receives its viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport-dependent early return discards known host exclusions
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

<!-- done: 5 findings, files read: 9 -->
