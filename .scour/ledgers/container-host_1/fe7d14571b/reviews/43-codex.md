## Chrome remeasurement adds the scrollbar gutter to a pane's natural content width
- where: src/container-host/dom.ts:230 (reportChrome)
- scenario: Observe a border-box content measurement element with a persistent vertical scrollbar and pass its shell as chrome. On a shell style or resize notification, the fallback width is read from computed CSS width with only borders and padding subtracted. The natural width grows by the scrollbar gutter compared with the content-box width from ResizeObserver. It can stay inflated when the shell notification leaves the measurement element's content box unchanged.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: computed width is substituted for observed content-box width
- confidence: sure

## Width transitions can make every max-content probe return the constrained width
- where: src/container-host/dom.ts:61 (maxContentWidth)
- scenario: A measurement box uses a pixel width, inherits interpolate-size: allow-keywords, and has a width transition. Its text needs 240px unwrapped and wraps at 120px. Switching to max-content starts an interpolated width transition, so the synchronous computed-style sample can still read 120px. The inline width is restored before the transition reaches the intrinsic width, so content sizing keeps the wrapped width.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: function
- cause: intrinsic probe leaves width transitions active
- confidence: likely

## A flattened wrapper can paint below an earlier overlapping sibling at the same depth
- where: src/container-host/outcome-preview.ts:610 (reservePreviewDepths)
- scenario: An outer strategy overlaps equal-z siblings C and B in that child order. Drag A onto B to split it, with A's preview element mounted before C. The post-drop wrapper occupies B's later slot and should paint above C. Depth reservation leaves the wrapper's lowest layer tied with C because the previous slot has no children, so flattened A can paint below C in preview according to its existing DOM position.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: depth separation only follows a wrapper
- confidence: sure

## A drop preview advertises seam travel that the live placement controller refuses
- where: src/container-host/compute.ts:129 (runHostPreview)
- scenario: In a 600px strip with neighbor resizing, put three 240px panes in order and register a placement controller for the resize-locked third pane. The normal first seam has no travel because a drag would need to record a hold on that third pane. Preview appending a fourth 240px pane. The first seam still names the same pair, so it can pass the preview's handle check, but the projected row lacks the placement-control marker and advertises travel. Dispatch uses the live row and refuses that travel.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: preview row omits host placement controls
- confidence: likely

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts
<!-- done: 4 findings, files read: 7 -->
