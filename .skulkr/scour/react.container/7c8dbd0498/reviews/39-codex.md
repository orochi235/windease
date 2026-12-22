## A replacement pane inherits the previous pane's unplaced measurement width
- where: src/react/Container.tsx:508 (StoreContainer)
- scenario: Replace a placed, content-height pane with a different pane registered under the same ID before React observes an intermediate render, and have the strategy initially leave the replacement unplaced. The replacement's measurement probe reuses the old pane's width when the viewport width is unchanged. Wrapped content can then report a height for the old pane's width and keep the replacement unplaced. A newly registered pane should get the initial probe width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement width cache keyed by node ID alone
- confidence: likely

## A layout split preview paints at the onto-pane's depth
- where: src/react/Container.tsx:817 (StoreContainer)
- scenario: In a layout split preview whose prospective source and onto-pane have different CSS depths, the shade is inserted beside the source placeholder but is assigned the onto-pane's depth. In an overlapping layout a third pane between those depths can cover a shade that should be above it, or be covered by a shade that should be below it. The shade should follow the prospective source placement's depth in layout mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: element-preview depth override also applied to layout previews
- confidence: sure

## Pointer bury announces an Enter confirmation that the handle ignores
- where: src/react/AffordanceHandle.tsx:269 (AffordanceHandle)
- scenario: With a screen reader, drag a bury-enabled seam past its threshold and hold it there. The live region says to press Enter to confirm. The key handler returns immediately while the pointer session exists, and pointer release commits the bury. The pointer announcement should describe release, and the keyboard announcement should describe Enter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one confirmation message for two gesture inputs
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
