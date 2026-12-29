## Changing an existing stylesheet can leave a reorder grip unable to claim touch
- where: src/react/dnd/useReorderSources.ts:403 (bindGripDisplay)
- scenario: A React app updates the text of an existing style element in head to switch a marked grip from block to ordinary inline. The grip remains connected at the same viewport size. The observer watches head's direct children and attributes, and the tree observer watches attributes only. Updating the stylesheet text triggers neither observer, so the grip never gets the inline-block mark needed for touch-action to apply. A swipe on the grip can scroll and cancel the drag until another event refreshes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet content mutations are outside the observed mutation types and depth
- confidence: sure

## Mounted grip watchers retain subscriptions for custom elements removed from their tree
- where: src/react/dnd/useReorderSources.ts:240 (watchUpgrades)
- scenario: Keep a reorder wrapper mounted while replacing a custom-element child that has yet to be defined. Rescanning the wrapper adds its current names but never leaves the waiting set for the removed name. Defining that removed element later still makes the wrapper scan its current grips. A long-lived wrapper that renders different lazy custom elements keeps accumulating obsolete subscriptions until definition or wrapper teardown.
- evidence: read
- severity: low
- fix:
- size: function
- cause: upgrade subscriptions are added on each scan and removed only on definition or disposal
- confidence: sure

## A placed grid can insert beside a covered sticky cell instead of the pane on top
- where: src/react/dnd/useDropIntentTarget.ts:1382 (useDropIntentTarget)
- scenario: In a row-flow grid wrapped by floatingStrategy, scroll a left-sticky cell to screen x=80–180, with a higher floating pane at x=100–200 crossing the same row. Drag an incoming pane to x=110 on the overlap with ordinary index drops enabled. The layer probe identifies the float and the hook removes the sticky cell from targetRects, but the grid resolver still uses mapped. Its first midpoint to the right is the covered sticky cell at x=130, so the insertion goes before that cell instead of before the float at x=150.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the grid resolver bypasses the filtered sticky hit list
- confidence: sure

## Structural drops can target empty space inside a boxless pane's bounding rectangle
- where: src/react/dnd/useDropIntentTarget.ts:500 (frontmostChild)
- scenario: In a CSS flow Zone with stackOnDrop, a display: contents pane renders two cards separated by a wide flex gap. Aim at the center of the gap, where neither card draws and no other pane's bounds reach. drawnBox unions the cards into one rectangle. frontmostChild treats the union as the only hit and the center band asks to stack onto that pane. A point in the gap should resolve to insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a bounding rectangle used to order fragments also acts as their filled structural hit area
- confidence: sure

## A boxless pane with visible descendants is omitted when it inherits hidden visibility
- where: src/react/dnd/useDropIntentTarget.ts:449 (drawnNodes)
- scenario: A CSS flow pane uses display: contents under an ancestor with visibility: hidden, with an element child explicitly set to visibility: visible. The browser renders the child and it can receive pointer events. The drop resolver returns no drawn nodes for the pane before reading its children, so the visible child has no insertion geometry and cannot be targeted for a split or stack.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited visibility is treated as a subtree-wide display exclusion
- confidence: sure

## Files read
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
