## A CSS-hidden root leaves its old unplaced list in the geometry registry
- where: src/react/focus/usePublishGeometry.ts:300 (usePublishGeometry)
- scenario: Mount a root with a stack that withholds a tab, then hide the root with CSS while keeping it mounted. The refresh drops the root's rect but skips the unplaced map update when ownership is lost. It then forgets the list it wrote, so unmounting cannot remove it either. The geometry source keeps reporting the tab as explicitly unplaced after the publisher disappears.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: ownership loss discards the cleanup reference without removing its entry
- confidence: sure

## A CSS-hidden nested container still publishes its children's focus rectangles
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Keep a placed child Zone mounted and set its shell's style to `display: 'none'` while its root stays visible. Its fixed-viewport strategy still returns placements. The hook detects that the shell is hidden, but only uses that result for roots. The nested Zone falls back to its parent's slot origin and publishes rectangles for children that have no rendered boxes, so directional navigation can still score those invisible children.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: display visibility is checked only for root ownership
- confidence: sure

## Offscreen measurement adjusts every pane width by the full viewport delta
- where: src/react/measure.tsx:84 (unplacedMeasureWidth)
- scenario: A two-column strategy places a content-height card at half the viewport width when its measured height fits. The card last fit at 200 px in a 400 px viewport. While it is withheld for lack of height, narrow the viewport to 300 px and restore enough height for the card at its 150 px column width. The probe measures at 100 px instead. Text can wrap to more lines there, so the strategy keeps withholding a card that fits.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx, src/layout-types.ts
- size: design
- cause: last-width extrapolation assumes one-to-one viewport sizing
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
