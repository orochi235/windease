## Reveal can show a replacement node or throw after its target disappears
- where: src/layout/seam-bury.ts:280 (commitReveal)
- scenario: An armed reveal targets a hidden pane. A synchronous `transaction.begin` listener for `seam-show` closes that pane. The ensuing `showNode` throws for the missing ID. If the listener remounts a hidden pane under the same ID, the gesture shows the replacement. The original gesture should do nothing once its target is gone.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: target lifecycle checked only before transaction.begin
- confidence: sure

## A controlled placement callback can interrupt hide restoration
- where: src/layout/seam-bury.ts:267 (commitBury)
- scenario: In a mixed controlled and uncontrolled strip, a controlled pane's restoration callback throws while processing a hide release, for example when its host rejects the proposed placement. The victim is already hidden and any later panes keep their drag-written sizes. The hide operation should preserve the row's restore state even if a placement owner throws.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: fallible owner callbacks interleaved with store restorations after hide
- confidence: sure

## Hide restoration applies old sizes to remounted panes with the same ID
- where: src/layout/seam-bury.ts:207 (commitBury)
- scenario: A seam resizes panes A and B, then the host remounts B under the same ID and same parent with a new size before release. The write set still contains B and the identity check is initialized from its new lifecycle, so hiding A overwrites the replacement B with the old pane's captured size and share. B's new placement should survive.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: pane identity captured at release instead of gesture start
- confidence: sure

## A hide release can proceed after its parent becomes arrange-locked
- where: src/layout/seam-bury.ts:235 (commitBury)
- scenario: A strip seam is armed to hide a pane. A synchronous `transaction.begin` listener for `seam-hide` sets the strip's `lock.arrange`. React checked the lock before opening the transaction, but the commit then hides the pane and forcibly restores its sizes. The newly locked strip should refuse the layout gesture.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: release revalidates victim and resize permissions but omits parent arrange permission
- confidence: sure

## The headless sticky clipping helpers clip seams through gaps between frozen panes
- where: src/layout/sticky.ts:54 (frozenBands)
- scenario: A grid freezes two separate heading rows on y, at y=0–20 and y=80–100 before scrolling. A horizontal seam at y=50 is completely clear. Following the README, a headless host passes `frozenBands` into `clipUnderBand`, which removes the seam because the single bounding rectangle covers y=0–100. React clips against the individual pane rectangles and leaves that seam alone.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: bounding union loses holes in frozen coverage
- confidence: sure

## Split preview reuses the target pane's collapse extent from the outer parent
- where: src/layout/split-preview.ts:36 (splitPreviewPlacements)
- scenario: A collapse policy keeps an empty group at 40px while it is a direct child of a particular toolbar and leaves it open elsewhere. Split onto that group. The target's preview item carries the toolbar's 40px collapse result into the prospective inner strip, where it takes precedence over strip sizing. After the drop the target is under the new split group and the same policy no longer collapses it, so the two panes divide the slot differently.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/structuralDrop.ts
- size: design
- cause: prospective layout copies a parent-dependent result from the old layout item
- confidence: sure

## Stack visibility reports a focusable child when the tab band uses the entire viewport
- where: src/layout/stack.ts:127 (stackStrategy.shownChildren)
- scenario: A headless host asks which children can receive focus with a 300×60 viewport and three stacked 24px title bars. The visibility query returns the active child, although layout clamps the band to 60px and gives the child a zero-height body. The query should agree with placement-based focus eligibility, which requires a positive extent on both axes.
- evidence: read
- severity: low
- fix: src/layout/stack.ts
- size: function
- cause: visibility query ignores available body geometry
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 7 findings, files read: 6 -->
