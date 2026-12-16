## A throwing placement owner leaves a seam hide partially restored
- where: src/layout/seam-bury.ts:265 (commitBury)
- scenario: A row mixes controlled and uncontrolled pane placement. During resize, a controlled pane accepts the new size. When the user releases an armed hide, its onPlacementChange handler throws on the restoration request. The victim is already hidden, and any later uncontrolled siblings in the restore loop keep their dragged sizes. The transaction never rolls back, so showing the victim again can leave the row squeezed.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: interleaved placement notifications and store mutations
- confidence: sure

## A seam reveal can show a replacement node or throw after the target is removed
- where: src/layout/seam-bury.ts:281 (commitReveal)
- scenario: A headless host calls commitReveal for a hidden pane. Its synchronous transaction.begin subscriber unregisters that pane when the seam-show transaction opens. The callback still calls showNode with the stale id and throws an unknown-node error. If the subscriber registers a different mounted pane under the same id, the reveal shows that replacement. The original hidden pane should be revalidated after the begin event.
- evidence: read
- severity: low
- fix: src/layout/seam-bury.ts
- size: function
- cause: lifecycle validation precedes synchronous transaction listeners
- confidence: sure

## Skyline can leave a box unplaced because a flush neighbor rounds inward
- where: src/layout/skyline.ts:30 (topOver)
- scenario: Pack 100.1×20, 20.1×20, 79.8×100, then 120.2×20 in a 200×100 bounded bin with no gap. The first two boxes make a 20px shelf whose computed end is 120.19999999999999. The third box stands beside it. The fourth should fit flush below the short pair, but the strict segment comparison counts the tall box's full height for a subpixel rounding overlap and rejects the placement. The outer width comparison already tolerates this rounding.
- evidence: read
- severity: medium
- fix: src/layout/skyline.ts
- size: line
- cause: exact segment boundary comparison amid tolerant fit checks
- confidence: sure

## Headless frozen-band clipping hides clear stretches of a seam
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: Freeze the x position of the first and last row's labels in a three-row grid, leaving the middle row's label unfrozen. Scroll until the frozen labels overlap a vertical track seam. The documented frozenBands and clipUnderBand combination treats the middle row as covered and can reduce the seam to zero height, while React keeps the exposed middle stretch by clipping against each label separately.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: axis-aligned bounding box fills gaps between sticky panes
- confidence: sure

## A replacement sibling inherits the previous pane's captured size on seam hide
- where: src/layout/seam-bury.ts:246 (commitBury)
- scenario: A host's seam-hide transaction.begin subscriber replaces a resized sibling with a new panel under the same ID and parent. The restore patch was prepared for the original sibling, but commitBury records identities after the subscriber runs. It accepts the new lifecycle as the one to restore and overwrites the replacement panel's declared size with the old sibling's pre-drag size.
- evidence: read
- severity: low
- fix: src/layout/seam-bury.ts
- size: function
- cause: restore identities captured after transaction.begin
- confidence: sure

## Split previews discard the inner strategy's paint order
- where: src/layout/split-preview.ts:49 (splitPreviewPlacements)
- scenario: A headless host supplies a split strategy to runStrategyForContainer that overlaps its two panes and places the start pane above the end pane using z. The preview gives both children the outer slot's z. A host sorting by depth and breaking ties by placement order then paints the end pane on top. The preview should preserve the relative paint order the inner strategy returned within the slot.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: design
- cause: slot depth replaces both child depths in the flattened preview
- confidence: sure

## A stack reports a focusable child when its tabs consume the entire body
- where: src/layout/stack.ts:127 (shownChildren)
- scenario: A host querying shownChildren passes a 240×72 viewport and three visible tabs with tabs set to stacked and tabSize set to 24. The hook reports the active panel as eligible for focus. The layout gives it a zero-height body, which the store's viewport-based focus projection excludes. The strategy can answer consistently when the caller supplies the viewport.
- evidence: read
- severity: low
- fix: src/layout/stack.ts
- size: function
- cause: visibility query ignores supplied viewport and tab geometry
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 7 findings, files read: 6 -->
