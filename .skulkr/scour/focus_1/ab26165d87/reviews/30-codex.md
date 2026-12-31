## A focus-scope callback failure aborts a batch of deferred move announcements
- where: src/focus/announcer.ts:250 (bindAnnouncer)
- scenario: One transaction moves a focused pane and its enclosing group to new parents. A host's `isInFocusScope` callback throws on the first queued move, for example during a transient host teardown. The callback runs outside `guarded`, so the microtask throws, the later move is never considered, and `draining` stays set. Geometry reads inside the announcement already isolate failures per move.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: focus-scope read outside the per-move guard
- confidence: sure

## Reordering a group can speak for a focused descendant outside the host's focus scope
- where: src/focus/announcer.ts:335 (announceReorder)
- scenario: Bind an announcer whose focus scope excludes Editor but still includes its enclosing group and that group's siblings. Keep model focus on Editor and reorder the group. The reorder speaks because peer projection checks the group's ID, while a cross-parent move of the same group stays silent because its handler checks Editor's ID.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: reorder checks the branch's scope instead of the focused pane's scope
- confidence: sure

## Reorder announcements count a newly roomy pane that the host still marks unplaced
- where: src/focus/announced-order.ts:124 (projectPeers)
- scenario: Reorder a measured two-column grid with fixed track widths of 0.5 and 100 pixels so a peer moves from the narrow column into the wide one. An undated geometry source still reports that the peer has no box and is explicitly unplaced, for example because a preview omitted it. The comparison counts the peer in the new ordinal. The old subpixel slot explains a small measurement but does not explain an explicit omission.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: function
- cause: asymmetric explicit placement check for newly admitted peers
- confidence: likely

## One stale measurement makes pane cycling group otherwise interleaved panes by root
- where: src/focus/resolve.ts:176 (cycleOrder)
- scenario: Two roots overlap in screen space. Root A has panes at x=0 and x=200, and root B has a pane at x=100 on the same y. With current boxes, F6 from the first pane in A goes to B. If B's pane is temporarily stale after a raise, the fallback walks each root to completion and F6 goes to A's second pane, even when a fresh layout projection puts B at the same x=100. Cycling is documented to use spatial order across roots.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: design
- cause: stale-box fallback sorts sibling lists before flattening the tree
- confidence: sure

## A rejected pagination trial can make raising an icon write a desktop window rank
- where: src/focus/arrangement.ts:150 (desktopStacking)
- scenario: Use a flowed pager over a desktop that iconifies minimized windows into a one-slot grid. Order minimized A and B, an unsized regular window, then minimized C and D. The four-item pagination probe rejects the unsized window but draws C shaded because A already took the icon slot. C and D ultimately get a separate page where C is an icon and D is shaded. With that page shown, raising C still treats it as a shaded window and can write a rank above D. Icons are supposed to keep the depth assigned by their inner layout.
- evidence: read
- severity: low
- fix: src/focus/arrangement.ts, src/layout/desktop/layout.ts, src/layout/page/strategy.ts
- size: design
- cause: shade collection includes rejected layout probes
- confidence: sure

## Tab selection inside a mirrored desktop pages using the outer pointer coordinates
- where: src/focus/arrangement.ts:435 (pageStateFor)
- scenario: Put a flowed pager in a desktop's bottom-right icon layer. Give its tab strategy a layout that fits both tabs when its layout pointer is in the right half and only one at a time otherwise. A pointer near the desktop's right edge is in the strategy's left half when the pager draws, so the second tab is on page 2. Selecting it recomputes the partition with the unmirrored pointer, treats both tabs as fitting on page 1, and leaves the second tab hidden.
- evidence: read
- severity: low
- fix: src/focus/arrangement.ts
- size: function
- cause: page-state recursion skips the desktop's coordinate transform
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

<!-- done: 6 findings, files read: 8 -->
