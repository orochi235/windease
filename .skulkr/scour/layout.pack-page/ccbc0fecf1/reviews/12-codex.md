## A bottom page bar leaves false vertical overflow
- where: src/layout/page.ts:516 (compose)
- scenario: Wrap desktop in a 100×100 page with a 20px bottom bar. Put an unclamped 15px-high window at y=70. The wrapper places its bottom at y=85, inside the outer viewport, but reports 5px of overflow from the 80px inner body. The same wrapper already subtracts the leading bar from top overflow that it absorbs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trailing bar omitted from overflow translation
- confidence: sure

## Assigned page acceptance changes the prospective child order
- where: src/layout/page.ts:146 (shownWithSource)
- scenario: An app wraps a custom strategy whose canAccept requires a header item to precede the body items. Dropping the header at index zero on an assigned page passes the prospective list in header-first order to page.canAccept. Page strips the header out and appends it after the body before asking inner.canAccept, so the valid drop is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source appended after filtering
- confidence: sure

## Legacy flat inner options can be rejected by the composite's config checker
- where: src/layout/inner-config.ts:81 (compositeSpec)
- scenario: With desktopStrategy(shelfStrategy), set the legacy flat config overflowMode to 'unplaced' to keep icons within the viewport. The shelf receives and honors that value when inner is absent, but the composite config spec only recognizes desktop's 'scroll' and 'clip', so the checker diagnoses the working shelf option as invalid.
- evidence: read
- severity: low
- fix:
- size: design
- cause: outer validator shadows overlapping inner key
- confidence: sure

## A cell move can be refused against a different page from the one on screen
- where: src/layout/page.ts:135 (shownWithSource)
- scenario: Use an assigned grid with maxItems: 2, two items on page 0 and one item on page 1. Show page 1 and drag its only item into a free cell on that page. cellAt finds the cell on page 1, but canAccept excludes the source when counting pages, clamps to page 0, then asks the grid to accept three items. The cell commit would only patch the existing child's cell and leave it on page 1.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: same-parent cell move treated as an arrival for page selection
- confidence: sure

## A reorder preview moves an incumbent off its pinned slot
- where: src/layout/preview-items.ts:18 (withPreviewItem)
- scenario: In a one-row grid with order A, P, B, C and P pinned at index 1, drag A to the end. The hover's resolved index puts A last, and the preview splice yields P, B, C, A. Commit reconstructs all slots around the pin, yielding B, P, C, A. P and B switch cells when the user releases the pointer.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: design
- cause: preview projects only the source's resolved index
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 5 findings, files read: 10 -->
