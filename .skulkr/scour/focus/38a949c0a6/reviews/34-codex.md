## A stack's zero-size body is considered a valid focus destination
- where: src/focus/strategy-visibility.ts:195 (shownChildren)
- scenario: Mount a stack with a 32px header in a 32px-tall container and put a focusable tab in it. When the focused pane elsewhere closes, succession can select that tab. The stack hook reports the active ID even though layout gives its body zero height, and the early return skips the extent check that navigation applies to that same tab.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: visibility hook bypasses measured layout
- confidence: sure

## Geometry-only hosts can navigate into a withheld tab using its last rect
- where: src/focus/navigable.ts:48 (isOpenPane)
- scenario: A headless host implements GeometrySource with rectOf alone and still has both tab rects when it switches the active stack tab. Next from the newly active first tab can select the formerly active second tab. The positive cached rect short-circuits the stack projection even though the published stack config withholds that tab.
- evidence: read
- severity: medium
- size: function
- cause: measured rectangle bypasses known strategy visibility
- confidence: sure

## Succession loses the selected slot when an auto-unsplit promotes its surviving pane
- where: src/focus/successor.ts:65 (isShownInAncestors)
- scenario: A stack has an ordinary tab first and an explicitly active auto-unsplit strip group second. Close the focused pane inside the group, leaving one survivor. The projection substitutes the survivor in child order but leaves activeId pointing at the removed group, so it falls back to the first tab and rejects the survivor. The actual unsplit retargets activeId to the survivor, leaving the displayed tab without the expected focus.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/split.ts
- size: function
- cause: projected replacement omits selection transfer
- confidence: sure

## Moving a sibling across parents silently changes the focused pane's announced position
- where: src/focus/announcer.ts:90 (bindAnnouncer)
- scenario: In an ordinary strip ordered Notes, Editor, Logs, focus Editor and move Notes to another strip. Editor becomes position 1 of 2. The move listener rejects the event because Notes does not contain focus, and the normal cross-parent move does not emit a reorder for Editor. The equivalent same-parent rank change is announced.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: move observer only follows the relocated subtree
- confidence: sure

## A move announcement can use the source pane's dimensions to omit its new position
- where: src/focus/announcer.ts:120 (bindAnnouncer)
- scenario: A host keeps the last rendered geometry until its next frame. Move a focused pane from a strip where it has been squeezed below one pixel into a stack that activates drops and has room for its body. The destination projection admits it, but its non-null source rect bypasses the new-arrival exception and fails hasReachableRect. The announcement omits position 1 of 1 even though the destination layout already determines it.
- evidence: read
- severity: low
- size: function
- cause: stale source bounds treated as destination bounds
- confidence: sure

## Home and End resolve against the former sibling group while a move is unpublished
- where: src/focus/resolve.ts:154 (builtinResolve)
- scenario: With publication throttled, move the focused Editor from one strip to another and resolve first or last before the move publishes. The resolver can select an old sibling that is still visible and reachable, even though Editor has left that group in truth. Next and prev reject the same stale source ancestry.
- evidence: read
- severity: medium
- size: line
- cause: endpoint intents skip source eligibility validation
- confidence: sure

## An assigned page can hand focus to an item its inner strategy never places
- where: src/focus/strategy-visibility.ts:202 (shownChildren)
- scenario: Use an assigned page with desktopStrategy() inside it, and put a focusable desktop icon and a window on the same page. Desktop without an inner icon layout reports icons as unplaced. On closing the focused window, the page visibility hook lists every assigned item when its inner strategy has no hook. The projection accepts that list even though it has a viewport and could verify that the icon has no placement.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: assigned page treats assignment as placement
- confidence: sure

## Reorder announcements ignore a host-withheld ancestor
- where: src/focus/announcer.ts:149 (bindAnnouncer)
- scenario: A geometry host marks a root unplaced when the workspace zooms another root, while keeping its children's cached rects. Model focus remains on Editor in the withheld root. Reordering Editor announces a new visible position because the ancestor check reads store lifecycle and strategy only, then the geometry filter reads siblings without checking their ancestors. Navigation rejects the same branch through isPlaced on the root.
- evidence: read
- severity: low
- size: function
- cause: announced reachability checks omit ancestor geometry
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
