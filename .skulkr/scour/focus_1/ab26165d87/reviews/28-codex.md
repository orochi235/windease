## Reordering a group can speak through a focus scope that excludes the focused pane
- where: src/focus/announcer.ts:335 (announceReorder)
- scenario: Bind an announcer with a geometry source that admits a group and its siblings but excludes the group's focused descendant, such as a host that supplies the group wrapper while another host supplies the descendant. Reorder the group within its row. The announcer finds the descendant through model ancestry and speaks the group's new position in the excluding scope. A cross-parent move of the same group checks the focused descendant's scope and stays silent there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scope check applied to reordered peers but omitted for the focused descendant
- confidence: sure

## One stale pane switches cross-root cycling from spatial order to subtree order
- where: src/focus/resolve.ts:179 (cycleOrder)
- scenario: Put two containers side by side, with pane top edges at y=0, y=100, and y=200 on the left and y=20 and y=120 on the right. Swap the bottom two left panes so their geometry is stale before the next draw. Cycling next from the upper-left pane stays in the left subtree and selects a pane below the upper-right pane. The documented spatial cycle should cross to the upper-right pane first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale-geometry recovery sorts only siblings and then flattens in subtree order
- confidence: sure

## Reorder announcements can count a newly eligible pane explicitly measured as unplaced
- where: src/focus/announced-order.ts:127 (projectPeers)
- scenario: In one transaction reorder the focused editor in a strip and expand a sibling from a placed zero-width slot to a positive width. Supply an undated geometry source that reports the sibling as unplaced independently of its width, with rectOf returning null and isPlaced returning false. The old layout's small slot explains a small measurement but does not explain an explicit placement refusal. The newly eligible sibling counts toward the spoken position, while navigation and arrival announcements exclude it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the newly admitted branch checks size and collapse but ignores explicit placement refusal
- confidence: sure

## Selecting a tab inside a desktop icon pager can open the wrong page
- where: src/focus/arrangement.ts:434 (pageStateFor)
- scenario: Configure desktopStrategy(pageStrategy(floatingStrategy(stackStrategy))) with icon minimization and a flowed pager. In child order, put a minimized floating pane without an explicit window size, then two minimized tiled tabs B and C. With a measured viewport, the desktop supplies a natural icon size for the floating pane, so the first page fits that pane with B and the second page contains C. setActiveChild(parent, B) replays pagination with the raw items, so the floating pane has no usable size and takes a singleton page, putting B on replay page 1. The desktop then draws actual page 1 with C.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/inner-config.ts
- size: design
- cause: wrapper traversal forwards icon membership without the desktop's icon item projection
- confidence: sure

## A parent render-mode change overwrites the old layout in a reorder comparison
- where: src/focus/announcer.ts:344 (announceReorder)
- scenario: Start with a strip capped at two visible items, with Editor focused at the head of [Editor, Logs, Preview]. In one transaction move Preview ahead of Logs and set the parent's hints.render to flow. The old arrangement had two reachable peers and the final arrangement has three. The comparison projects the old order through the final flow hint, sees Editor as 1 of 3 in both arrangements, and stays silent even though the comparison across the committed capacity change should report 1 of 3.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts
- size: function
- cause: historical parent reconstruction restores strategy settings but retains the final parent hints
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

<!-- done: 5 findings, files read: 8 -->
