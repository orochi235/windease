## Reordering the sole child on the last assigned page can be rejected by the previous page's capacity
- where: src/layout/page.ts:730 (canAccept)
- scenario: An assigned pager wraps a grid capped at one item. Page 0 and page 1 each hold one card, with no explicit pages count. Drag the page 1 card within its own container while page 1 is shown. Acceptance excludes the source from the page count, clamps the shown page to 0, then counts the source alongside page 0's card and rejects. Preview and committed same-parent reorder keep its page assignment, so the grid should see only the page 1 card.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-types.ts
- size: design
- cause: acceptance treats an incumbent reorder as an arrival
- confidence: sure

## A pager drops the wrapped float hook's explicit float classification
- where: src/layout/page.ts:410 (pageFloat)
- scenario: Wrap floatingStrategy() in a pager and target a panel with content sizing, a measured 240×160 box, a 120×80 preferred size and no floating flag in a stack drop. With no inner tiler, floatingStrategy treats every child as floating. The pager forwards replace but omits floats, so floatWrapProjection misses the measured size and the prospective wrapper uses the 120×80 hint. prepareFloatWrap calls replace, gets the slot, and uses 240×160 for the committed wrapper.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: float classification hook omitted in adapter
- confidence: sure

## A flowed strip puts a hidden page-leading pane's reveal handle on the preceding page
- where: src/layout/page.ts:285 (paginate)
- scenario: A flowed pager wraps a neighbor-resizing strip with maxItems: 2 and overshoot: 'hide'. Four panes A, B, C, D show as A/B and C/D. On page 2, drag the C/D seam to hide C. D still occupies page 2, but C's reveal handle disappears from it and appears on the full A/B page. Revealing C there restores it on page 2 while the user is still looking at page 1. C's opener belongs with the slot it restores.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hidden slots are assigned solely by the preceding visible child
- confidence: sure

## A nested config check labels an active desktop setting as ignored
- where: src/layout/inner-config.ts:100 (compositeSpec)
- scenario: Configure desktopStrategy(floatingStrategy(stripStrategy)) with outer overflowMode: 'clip' and inner: {}. The desktop reads 'clip' and suppresses window overflow, but floating's inherited flat conflict says overflowMode is ignored when inner is set. The composite copies that conflict to the outer level even though desktop owns and uses the key there.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: flat inner conflict copied across an owning wrapper
- confidence: sure

## Assigned visibility queries include children the inner layout withholds
- where: src/layout/page.ts:674 (shownChildren)
- scenario: On an assigned page backed by shelfStrategy, give one card a preferred width greater than the viewport. Shelf reports it unplaced and has no shownChildren hook. The pager answers with all assigned IDs including that card, so focus succession can select the invisible card without running the available layout fallback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: missing inner visibility query is treated as placement of every page member
- confidence: sure

## Bounded justified rows discard the target-height objective once preferred rows overflow
- where: src/layout/justified.ts:64 (fittingRows)
- scenario: Lay out twelve square photos in a 600×450 bin with rowHeight: 200 and overflowMode: 'unplaced'. The preferred 200px rows overflow vertically. The fallback fits all twelve as two 100px rows because it chooses the shortest total height. Three 150px rows also fit all twelve in the permitted height band and have a squared deviation of 7,500 versus 20,000 for the returned rows. The documented objective chooses the closer feasible breaks.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: bounded fallback ranks equal-length prefixes by height alone
- confidence: sure

## A page bar disables cell drops into scrolled grid rows below the page body
- where: src/layout/page.ts:749 (cellAt)
- scenario: Use an assigned pager with a 20px top bar, an inner scrolling grid with fixed-height rows and cell drops enabled. Scroll until a lower row is visible, then drag a card onto its own cell. The React binding supplies a content-space point, including scroll. The pager rejects every y at or below the body's original bottom, so that visible cell cannot be hit. The grid's own cell lookup can address the row.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: body viewport height is used to bound content-space hit testing
- confidence: sure

## Flowed pagination overwrites an inner desktop's explicit clipping mode
- where: src/layout/page.ts:79 (boundedOptions)
- scenario: Use pageStrategy(desktopStrategy(gridStrategy)) in flowed mode with an icon grid and inner: { overflowMode: 'clip', inner: { cols: 3 } }. A desktop window placed partly outside the body should leave clipping to the host. The pager overwrites the desktop's 'clip' with 'unplaced' while also bounding the grid, so the desktop reports window overflow and the host can scroll to content that was configured to clip.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: pagination imposes its capacity policy on each wrapper's own overflow setting
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 8 findings, files read: 11 -->
