## A duplicate root can publish its nested pane geometry under the other view's origin
- where: src/react/focus/usePublishGeometry.ts:255 (usePublishGeometry)
- scenario: Mount two placed views of the same root and nested container, with different padding between the nested placement slot and its layout shell. The later root owns the live root and direct child rects. Refresh geometry after the earlier nested shell's inset changes. Both nested publishers follow the same live parent slot, and the earlier view can overwrite a grandchild's rect with the winning slot plus the earlier view's inset. The unchanged winning nested view sees a live entry and skips rewriting it at line 314, leaving navigation to compare a rect from neither view.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: root ownership stops at the first level
- confidence: sure

## Scroll inside a descendant shadow root leaves cached geometry stale
- where: src/react/focus/usePublishGeometry.ts:129 (usePublishGeometry)
- scenario: Render a nested container through a shadow portal inside its parent's placed slot, as in Container.root-origin.test.tsx, and place the scroller inside that shadow root around the nested shell. Scrolling moves the shell relative to its enclosing slot without resizing either. Only root publishers bind scroll listeners, and their listeners cover the window and shadow boundaries above the root. The descendant's non-composed scroll therefore never refreshes its published child rects. A caller reading the geometry source after scrolling gets the old positions until an unrelated refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll listeners omit descendant shadow boundaries
- confidence: sure

## Measuring a flow grid confines the child grid to the first outer track
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: Set a nested flow Zone's style to display grid with two equal gridTemplateColumns, and give it hints.sizing.h = 'content' inside a placed strip. The inherited measurement grid becomes the outer grid's only direct item and is auto-placed in its first column. Its 100% width is that column's width, so the two Panels lay out in two half-sized tracks inside the first outer column. Text can wrap and increase the reported natural height. The same flow grid without measurement uses both full-width tracks.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: measurement wrapper duplicates the grid formatting context
- confidence: sure

## A measured column flex Zone reports the height assigned by its parent
- where: src/react/measure.tsx:19 (MeasuredContent)
- scenario: Put a flow Zone styled display flex and flexDirection column inside a vertical strip, and declare sizing.h = 'content'. Give its children a combined intrinsic height of 40 px and let the strip start it at a 120 px fallback height. The Zone shell fills the placement and the measurement box's flex: 1 1 auto grows to fill the shell. ResizeObserver reports 120 px back as the natural height, so the pane stays at its fallback instead of shrinking to its contents.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the measurement box grows on the measured axis
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 5 -->
