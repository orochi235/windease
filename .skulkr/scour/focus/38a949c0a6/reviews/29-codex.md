## Deferred move announcements can abort on a geometry callback error
- where: src/focus/announcer.ts:109 (bindAnnouncer)
- scenario: A headless host supplies geometry backed by its layout cache and throws when asked for a child whose layout has been invalidated by a move. The deferred callback reads geometry before entering its listener guard, so the error escapes as an uncaught microtask exception and any other queued move announcements are lost. The guard should cover the whole per-move calculation.
- evidence: read
- severity: low
- size: function
- cause: listener guard covers only announcement delivery
- confidence: sure

## Unknown strategy visibility can hand focus to an unplaced pane
- where: src/focus/strategy-visibility.ts:118 (shownChildren)
- scenario: In an attached column layout, give A and C preferred sizes and leave focusable B without a size. Hide the focused pane A. The strategy has no shownChildren hook, so the successor search treats visibility as unrestricted and focuses B even though the layout withholds it and C is available. A custom hook that returns undefined to request a layout run hits the same problem at the return on line 159.
- evidence: read
- severity: medium
- size: function
- cause: unknown visibility is treated as visible without running layout
- confidence: sure

## Focus succession includes children excluded by the container host
- where: src/focus/strategy-visibility.ts:133 (shownChildren)
- scenario: Create a ContainerHost with an includeChild predicate that excludes a visible, focusable pane B, as supported by the host constructor. With strip children A, B, C, focus A and hide it. The visibility projection sends B to the strip anyway, so the built-in successor prefers B even though the host renders C and never places B.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/focus/successor.ts
- size: design
- cause: focus host registration omits the child filter
- confidence: sure

## Rect-only navigation can select an inactive tab
- where: src/focus/navigable.ts:39 (isOpenPane)
- scenario: A headless stack host reports measured rectangles for both tab bodies while keeping the inactive one mounted. With active tab A beside inactive tab B in child order, resolve next from A using a GeometrySource that implements only rectOf. B passes the rectangle and lifecycle checks and is returned even though the stack withholds it.
- evidence: read
- severity: medium
- size: function
- cause: strategy visibility is checked only for panes with a collapse answer
- confidence: sure

## An active drag can be ignored when projecting eligible children
- where: src/focus/strategy-visibility.ts:145 (shownChildren)
- scenario: An attached custom layout honors collapse({ to: 0, dragTo: 120 }) and places an empty pane whenever its collapse extent is positive. Its shownChildren query uses the same rule. During an accepted drag the host lays out that pane at 120 pixels, while the focus projection supplies an extent of zero and excludes the pane from successor selection.
- evidence: read
- severity: low
- fix: src/container-host/wire.ts
- size: function
- cause: focus host registration omits the active drag
- confidence: sure

## Moving into a withheld subtree announces a visible position inside it
- where: src/focus/announcer.ts:109 (bindAnnouncer)
- scenario: With the README's headless announcer binding, move the focused pane into a group on an inactive stack tab that does not activate on arrival. The group has a strip whose local layout places the pane. The announcement gives the pane a position in that group even though the stack withholds the entire group. A direct move to a withheld tab already omits the position.
- evidence: read
- severity: medium
- size: function
- cause: move announcement checks local visibility without checking ancestors
- confidence: sure

## Focus succession can choose a pane below the navigation size floor
- where: src/focus/successor.ts:53 (isShownSuccessor)
- scenario: An attached strip has three focusable panes, with the middle pane assigned 0.5 layout pixels by a fractional measured or fixed extent. Close the first pane. The strip visibility query admits every positive main-axis extent, so the successor can be the middle pane, even though keyboard navigation excludes its rect under the one-pixel floor and the third pane is reachable.
- evidence: read
- severity: low
- fix: src/layout/strip/strategy.ts
- size: function
- cause: structural focus visibility uses a different minimum extent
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

<!-- done: 7 findings, files read: 9 -->
