## Moving focus into a stack can announce a position for a tab the stack withholds
- where: src/focus/announcer.ts:82 (bindAnnouncer)
- scenario: Move the focused Editor into a stack with an explicit active tab and no show-on-drop option. The projected shown set excludes Editor, but the fallback forces Editor into the count and announces a visible sibling position for a tab the stack will not show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: authoritative exclusion treated as missing visibility data
- confidence: sure

## A focusable pane disappears from navigation when all of its children are withheld
- where: src/focus/navigable.ts:40 (navigableLeaves)
- scenario: A placed, focusable recursive panel has an assigned-page layout with one visible child on another page. The child is explicitly unplaced, so the walk adds neither the child nor the panel. The panel is the only reachable focus target in its branch and should remain available, as it does when its only child is hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf status decided before filtering unplaced children
- confidence: sure

## Collapsed container metadata is ignored when walking to its descendants
- where: src/focus/navigable.ts:40 (navigableLeaves)
- scenario: A host reports a container as collapsed with a nonzero rail rect while its previous child bounds are still registered. The walk accepts the rail dimensions and returns the children as navigation targets, even though the geometry source explicitly reports that their ancestor is shut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse checked only for terminal nodes
- confidence: sure

## Bulk moves predict the focused tab will activate even when a different tab wins
- where: src/focus/announcer.ts:81 (bindAnnouncer)
- scenario: Move two tabs into a stack configured with show: 'dropped' using store.moveNodes, with the second arriving tab focused. The announcer projects activation for that second tab and says it is position 1 of 1. The operation activates the first arriving tab, leaving the focused arrival withheld.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/events.ts
- size: design
- cause: per-node event lacks the batch activation target
- confidence: sure

## Navigation overrides can choose a child inside a zero-size branch
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: A host using rectOf alone reports a group at zero width and still has a valid-looking rect for its child. A navigation policy returning that child wins and directs focus into the zero-size branch. Normal geometric navigation rejects the entire branch with the same input.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: override checks ancestor placement flags but ignores measured ancestor extent
- confidence: sure

## A just-hidden child can temporarily remove its focusable parent from the keyboard ring
- where: src/focus/navigable.ts:37 (navigableLeaves)
- scenario: With lifecycle dwell enabled, hide a recursive panel's only child while both boxes still have geometry. The child is excluded as soon as it becomes hidden in truth, but its published visible record still makes the panel take the non-leaf branch. F6 skips the entire panel until the hide publishes, even though the panel stays visible throughout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf classification and target eligibility use different lifecycle views
- confidence: sure

## Closing a pane can send focus to a collapsed strip rail
- where: src/focus/successor.ts:40 (isShownSuccessor)
- scenario: In a strip ordered Editor, empty focusable Sidebar, Preview, configure collapse({ to: 24 }) and close Editor while focused. Strip's shownChildren admits Sidebar because its extent exceeds the minimum, so succession focuses it ahead of Preview. The rendered rect is explicitly collapsed, which makes navigation refuse Sidebar as a target.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: strategy visibility and navigation disagree about nonzero collapsed rails
- confidence: sure

## Succession can choose a sibling that still overflows after the close
- where: src/focus/successor.ts:93 (chooseSuccessor)
- scenario: In a 100px strip with overflowMode: 'unplaced', put a focused 10px Editor before a 70px Preview, a 70px Inspector and a 30px Status. Closing Editor leaves Preview and Status placed and Inspector withheld. If Preview has no focus capability, succession selects Inspector ahead of Status because the strip's query checks the count cap and omits the viewport budget.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout/strip/strategy.ts
- size: design
- cause: succession treats a viewport-independent count as final placement
- confidence: sure

## Reordering across a strip capacity cutoff announces a position from the previous layout
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: In a strip with maxItems: 2 and child order [Editor, Preview, Inspector], focus Editor and reorder it last. The reorder event fires synchronously against the old geometry, which still places Editor and Preview. The live region says Editor moved to position 2 of 2, although the new placed pair is Preview and Inspector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-reorder ordinal calculated from pre-reorder placement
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
