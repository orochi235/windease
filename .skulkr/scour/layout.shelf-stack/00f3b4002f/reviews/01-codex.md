## A hide bury can restore some panes and then throw before hiding the victim
- where: src/layout/seam-bury.ts:196 (commitBury)
- scenario: A host starts a strip seam gesture, captures three panes, and resizes the row. It then enables `lock.resize` on a later pane before committing the captured hide. The restore writes an earlier changed pane, then `patchPlacement` throws on the locked pane. The first restoration survives and the victim stays visible. Restoration and hiding should be validated together before either takes effect.
- evidence: read
- severity: medium
- size: function
- cause: restore writes precede validation of the remaining restoration and hide operations
- confidence: sure

## A hide bury can leave dragged sizes in place under publication throttling
- where: src/layout/seam-bury.ts:186 (commitBury)
- scenario: Capture a strip's published sizes, then resize and release a hide gesture before a configured notify delay publishes the last size writes. The published placements can still equal the capture, so the restore skips them even though truth contains the dragged sizes. The victim hides, but revealing it later uses the dragged sizes. Restoration needs to compare against current mutation state.
- evidence: read
- severity: medium
- size: function
- cause: restoration compares against delayed published placement
- confidence: sure

## A hide bury can skip restoring a controlled pane whose last resize is still queued
- where: src/layout/seam-bury.ts:195 (commitBury)
- scenario: A controlled strip panel's placement callback queues the proposed resize for a later render. The user releases an armed hide before that update is applied. The store still holds the captured placement, so the restore never calls the controller with the original value. When the queued update lands, the pane retains the dragged size on reveal. This also happens with store throttling disabled because a controlled write goes to the host.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: store equality is used as evidence that no controlled resize was sent
- confidence: likely

## A bounded shelf rejects an item that fits turned in the current row
- where: src/layout/shelf.ts:77 (shelfStrategy.layout)
- scenario: Pack 60×30 and 55×35 items into a 100×60 bin, in that order, with rotation enabled and no gap. The second fits turned at (60,0) as 35×55, raising the row. The current-row selector discards it, then neither orientation fits below the first row, so it goes to unplaced despite fitting in the open row.
- evidence: read
- severity: medium
- size: function
- cause: current-row selection discards a fitting turn when it raises the row
- confidence: sure

## Split previews omit sizing hints that the committed split uses
- where: src/layout/split-preview.ts:26 (splitPreviewPlacements)
- scenario: Preview a horizontal split in a 300px-wide grid cell with two ordinary panels that prefer widths of 200px and 100px. The preview hands the strip IDs alone and draws two 150px panes. The committed split clears the old placement size and share but retains the panels' hints, so the new strip draws 200px and 100px panes. The preview should project the same child inputs as the committed strip.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: synthetic layout items omit persistent child sizing inputs
- confidence: sure

## Split previews lose the original slot's stacking level
- where: src/layout/split-preview.ts:35 (splitPreviewPlacements)
- scenario: Hover a split onto an overlapping desktop window currently visible at a positive z. Both preview panes are written back into the desktop's placement map at z 0, so another overlapping desktop window can cover the preview, even where the original window was visible. The prospective panes should retain the slot's stacking level relative to its siblings.
- evidence: read
- severity: medium
- size: line
- cause: translated preview rects hard-code z to zero
- confidence: sure

## Stacked tab bars can extend outside their reported band
- where: src/layout/stack.ts:86 (stackBands)
- scenario: Resize a bottom-tab stack with five 24px bars to 80px high. The band is clamped to y=0 through 80, but the last bar is reported at y=96 through 120. A host drawing tabs from those channels inside a clipped stack loses the last tab entirely. The child bar geometry should remain inside the band or account for an explicit overflow region.
- evidence: read
- severity: medium
- size: function
- cause: band thickness is clamped independently of its constituent bars
- confidence: sure

## Sparse frozen cells hide a seam through uncovered rows
- where: src/layout/sticky.ts:38 (frozenBands)
- scenario: In a resizable grid with 50px tracks and no gap, freeze only the first and fourth cells of column zero using `sticky: 'x'`. At scroll.x=75 the two frozen cells cover x=75–125 and y=0–50 or 150–200. The seam near x=100 gets clipped across y=0–200, losing the exposed segment through the second and third rows. Clipping should use the actual covered intervals at the seam.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: design
- cause: a single bounding rectangle bridges gaps between frozen cells
- confidence: sure

## A hide bury overwrites unrelated size changes made after the gesture began
- where: src/layout/seam-bury.ts:185 (commitBury)
- scenario: A host changes the saved width of a hidden sibling while a visible strip seam is being dragged. The seam cannot resize the hidden sibling, but the capture includes it and the commit treats its changed width as a gesture write. It restores the old width, losing the host's change when that sibling is shown later.
- evidence: read
- severity: medium
- size: design
- cause: restoration identifies gesture writes solely by differences from a whole-row snapshot
- confidence: sure

## A one-pane split preview leaves the original target visible under the incoming pane
- where: src/layout/split-preview.ts:36 (splitPreviewPlacements)
- scenario: Configure `splitConfig: { maxItems: 1 }` and preview a start-edge split. The strip places the incoming pane first and withholds the target. The helper returns only the incoming rectangle and signals success, so the host overlays it on the original target placement, which is still present. After drop, the target is withheld. A partial preview must carry the withholding decision or decline to replace the slot.
- evidence: read
- severity: low
- fix: src/container-host.ts
- size: function
- cause: partial placement output loses the split strategy's unplaced decision
- confidence: sure

## Files read
src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 10 findings, files read: 6 -->
