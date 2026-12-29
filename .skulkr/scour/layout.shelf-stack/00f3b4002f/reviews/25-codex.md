## Shelf padding can underreport the scroll extent in a narrow viewport
- where: src/layout/shelf.ts:88 (shelfStrategy.layout)
- scenario: Lay out a 50 px wide card in a 10 px wide scroll-mode shelf with 16 px padding. The inner width clamps to zero, so the inner pass reports 50 px overflow. The translated card runs from x=16 to x=66, but a host sizing its scroll surface to viewport plus reported overflow gets only 60 px. The result needs to cover at least the card's far edge.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: returning inner overflow after clamping and translating the viewport
- confidence: sure

## An unchanged workspace root can block restoration of another root's size
- where: src/layout/seam-bury.ts:261 (restoreSeam)
- scenario: A workspace seam captures a resized root and its siblings. The gesture changes one root's width, and a sibling gains a resize lock while keeping its original size. On cancel, restoreSeam returns false and leaves the dragged width in place because it checks the unchanged sibling's lock even though no write to that sibling is needed. The equivalent unchanged child in a container skips the lock check.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: root branch falls through to the lock check without a size change
- confidence: sure

## A custom seam writer can restore a captured size onto a replacement pane
- where: src/layout/seam-bury.ts:268 (restoreSeam)
- scenario: A host passes its placement writer to restoreSeam for a captured row containing A and B. A's controlled placement callback synchronously removes B and registers a different pane with B's ID in the same row. The restore loop already queued B's patch, so its next writer call applies the old pane's size to the new one. Recheck the captured lifecycle and parent immediately before handing each patch to the writer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: identity checked during preflight only
- confidence: sure

## Changing an unrelated lock prevents a seam cancel from undoing a size hold
- where: src/layout/seam-bury.ts:261 (restoreSeam)
- scenario: A custom strip seam temporarily pins a resize-locked neighboring pane to its rendered width, as in the existing restoreSeam test for held panes. While the gesture is active, the app adds a hide lock to that pane and keeps its resize lock. The lock object changes, so cancel now refuses the entire restoration. A resize lock that was already present should still allow undoing the size hold.
- evidence: read
- severity: low
- fix:
- size: line
- cause: comparing the whole lock record instead of the resize permission
- confidence: sure

## A stack drops the minimum size of a tab it still gives the full body
- where: src/layout/stack.ts:180 (stackStrategy.limits)
- scenario: A stack nested in a strip has an active sidebar tab with a 160 px minimum width, and that tab itself is a container. Its last child leaves and the store's collapse policy returns a collapsed extent for it. The stack still lays out that tab in its normal body, but excludes its width floor from the limits sent to the parent. The parent can squeeze the tab below 160 px even though stack placement ignores collapse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: limits honor the collapse flag that stack placement ignores
- confidence: sure

## A nested stack loses the size cap shared by all its tabs
- where: src/layout/stack.ts:175 (stackStrategy.limits)
- scenario: Put a stack with two 240 px max-width tabs in a horizontal strip, with a tab band on top and no padding. The stack's limits report no width cap, so a strip that assigns the stack 400 px gives the active tab a 400 px body. The documented derived-limit behavior should carry the tabs' shared 240 px cap into the parent layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack derives child floors but omits child caps
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 6 findings, files read: 5 -->
