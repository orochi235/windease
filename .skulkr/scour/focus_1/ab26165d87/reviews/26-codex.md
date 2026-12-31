## A stale pane in one root changes cycle order in other roots
- where: src/focus/resolve.ts:176 (cycleOrder)
- scenario: Two side-by-side roots each contain a top and bottom pane. With current geometry, cycling visits both top panes before either bottom pane. Reorder a child in a third root and cycle before that root draws again. The single stale pane switches the entire ring to depth-first traversal, visiting the first root's bottom pane before the second root's top pane even though all four boxes are current and unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global fallback replaces spatial sorting with subtree traversal
- confidence: sure

## Selecting a flowed tab under a mirrored desktop can open the wrong page
- where: src/focus/arrangement.ts:419 (pageStateFor)
- scenario: Wrap a flowed pager around the pointer-sensitive stack used by the existing tab-selection test, then use that pager as a desktop's icon strategy. Put both tabs in the icon layer, set iconFrom to bottom-left, omit the pager bar, and put the pointer 10 px from the bottom of a 400 px viewport. The drawn pager sees y=10 and puts the two tabs on separate pages. setActiveChild for the second tab probes at y=390 and thinks both are on page zero, so it updates activeId while leaving the first page on screen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapper walk forwards items and options without transforming the pointer
- confidence: sure

## Reordering an ancestor can announce focus outside the host scope
- where: src/focus/announcer.ts:330 (announceReorder)
- scenario: Editor holds model focus inside a Group. A scoped host reports Editor outside its focus scope while Group and its siblings are in scope. Moving Group to a different parent is silent for this host, but reordering Group among its siblings speaks Group's new position. The reorder checks the scope of the sibling branch and never checks the focused Editor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the reorder path omits the move path's focused-pane scope check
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

<!-- done: 3 findings, files read: 8 -->
