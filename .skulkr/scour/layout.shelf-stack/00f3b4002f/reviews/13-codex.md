## A reveal can throw or show a replacement after the transaction opens
- where: src/layout/seam-bury.ts:280 (commitReveal)
- scenario: A hidden pane's reveal opens the seam-show transaction. A synchronous transaction.begin listener unregisters the pane because its document has closed. showNode then throws for the missing ID. If the listener registers a hidden pane with the same ID, the stale reveal shows that replacement instead. The original reveal should be discarded in either case.
- evidence: read
- severity: medium
- size: function
- cause: lifecycle check precedes the synchronous transaction notification
- confidence: sure

## A captured resize can restore an old size onto a replacement pane
- where: src/layout/seam-bury.ts:246 (commitBury)
- scenario: In a neighbor-resize strip, drag a seam toward hiding pane A and let the gesture resize pane B. Before release, the host replaces B with a new pane registered under the same ID in the same strip. A remains the seam's valid hide target. The restoration sees B in the write set and takes its identity from the replacement at commit time, so it overwrites the new B's size and share with the original B's values. Only the instance present at capture should receive its old sizing.
- evidence: read
- severity: medium
- size: design
- cause: capture records sizes by ID without recording node identity
- confidence: sure

## A failed controlled restoration leaves the hide only partly completed
- where: src/layout/seam-bury.ts:265 (commitBury)
- scenario: Two neighbor panes were resized, the first with a registered placement controller and the second using store placement. The first controller applies placement through a store setter. A synchronous hide observer locks the first pane before the restoration callback runs, so that setter throws. The victim has already been hidden and the second pane's restoration never runs. The committed hide should complete its own store restores even when a controlled placement notification fails.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: external placement callbacks run between committed store mutations
- confidence: sure

## Split previews discard the inner strategy's stacking order
- where: src/layout/split-preview.ts:49 (splitPreviewPlacements)
- scenario: Register a custom strip strategy that uses overlapping placements and gives the first pane z=2 and the second z=0. Drop a pane onto a sibling with a layout split preview. The preview assigns both panes the target slot's z, so its paint order follows the outer renderer's tie order and can put the second pane over the first. After the drop the nested strategy paints the first on top. The preview should preserve relative depth within the split.
- evidence: read
- severity: low
- size: design
- cause: flattening copies the slot depth to each child
- confidence: sure

## The public sticky clipping helpers hide seams in gaps between frozen cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: A non-DOM grid host follows the README and uses frozenBands with clipUnderBand. Mark only the first-column cells in rows 0 and 2 sticky on x, leaving row 1 ordinary. Scroll a column seam beneath that column. The returned x band includes row 1, so the seam is clipped there even though no frozen cell covers it. The React path uses the actual cell rectangles and leaves that stretch available.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: a single bounding rectangle fills gaps between sticky placements
- confidence: sure

## A hiding seam can leave keyboard focus on a pane it restores to zero width
- where: src/layout/seam-bury.ts:259 (commitBury)
- scenario: In a 300px horizontal strip with neighbor resizing and overshoot set to hide, start with fixed widths A=200, B=0 and C=100. Focus A, whose minimum is 80px. Drag the seam between A and B to A's floor and release after arming the hide. Hiding A runs focus succession while B still has its temporary 120px width, so the store focuses B. Restoration then puts B back at zero, with focus still there. Succession should choose C from the final layout.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/succession.ts
- size: design
- cause: hide triggers focus succession before restoring the row
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 6 findings, files read: 6 -->
