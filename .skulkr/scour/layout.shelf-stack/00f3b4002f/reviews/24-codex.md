## Shelf reports overflow from the inner bin after shifting placements
- where: src/layout/shelf.ts:88 (shelfStrategy.layout)
- scenario: A 100px-tall card in a 50px-tall scrolling shelf with 30px padding is placed at y=30 and ends at y=130. The shelf reports 100px of vertical overflow from the clamped 0px inner viewport. The placed content exceeds the outer viewport by 80px.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: function
- cause: inner overflow reused in outer coordinates
- confidence: sure

## A stale reveal handle can show a pane that moved to another container
- where: src/layout/seam-bury.ts:436 (commitReveal)
- scenario: A headless host follows the README's trackReveal and commitReveal sequence. It arms a handle for a hidden pane in strip A, then the app moves the still-hidden pane into unlocked strip B before release. commitReveal reads B as the expected parent and reveals the pane there. The handle from A should no longer commit. The same gap lets the old handle reveal a replacement hidden pane that reuses the ID.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts, src/layout/strip/handles.ts, src/layout-types.ts, README.md
- size: design
- cause: release resolves ownership from the current target
- confidence: sure

## Stack size limits drop the floor of a tab that stack layout still treats as open
- where: src/layout/stack.ts:180 (stackStrategy.limits)
- scenario: An empty group used as a tab has minSize.h=120. A collapse policy supplies an extent for empty containers. Stack layout still gives this active tab the full body and draws it as an open tab, as stack does for collapsed items. Its limits query drops the tab's 120px floor anyway. With a 24px header and no other tab floors, an outer vertical strip can squeeze the stack below 144px and leave the tab below its minimum.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: line
- cause: limits honor collapse while layout ignores it
- confidence: sure

## Canceling a custom seam drag reverts unrelated sibling resizes
- where: src/layout/seam-bury.ts:253 (restoreSeam)
- scenario: A host uses the README's captureSeam and restoreSeam recipe for a seam between A and B in a three-pane strip. Between pointer events, the app updates C's placement size to 160px. On Escape, restoreSeam restores C's old size along with A and B because the capture contains every sibling and restoration compares only current and original values. C's independent resize should survive, as it does with the built-in drag's write log.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts, README.md
- size: design
- cause: cancellation tracks original sizes without tracking drag writes
- confidence: sure

## Sorted shelf layouts can split items across pages even when they fit on one
- where: src/layout/shelf.ts:96 (shelfStrategy.layout)
- scenario: Use pageStrategy(shelfStrategy) in flowed mode with a 100×100 body and inner sort 'width' and overflowMode 'unplaced'. Give it 60×40, 30×60, 20×55, 5×5 and 35×40 cards in that order. The four-card prefix refuses the 20×55 card because the 30×60 card makes the first row 60px tall. With all five cards, the 35×40 card sorts into the first row and the 30×60 and 20×55 cards fit together below it. The pager stops on the failed four-card probe and puts just two cards on the first page, even though all five fit together.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts, src/layout/page/paginate.ts
- size: design
- cause: width sorting changes earlier row breaks as a prefix grows
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 5 -->
