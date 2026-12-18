## A fixed-size tab can disappear after the documented size-less float
- where: src/tear.ts:331 (floatNode)
- scenario: Give a tab `placement.size: { w: 240, h: 160 }` and no preferred or measured size. Float it into `floatingStrategy(stripStrategy)` with only `at`, as allowed by the size guidance in docs/concepts.md. The move leaves the fixed size in placement and supplies no preferred size. The floating layer reads only natural and preferred size, computes a zero extent, and withholds the tab. It should display at the usable size it already had.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: tear size guidance and floating layout use different size sources
- confidence: sure

## A float hook misses the source measurement configured on the drag engine
- where: src/tear.ts:414 (evaluateFloatPlacement)
- scenario: A headless host provides `DragEngineOptions.naturalSizeOf` for a tab with `hints.sizing`. A custom destination float hook uses `incoming.natural` to constrain the pane's position, as permitted by the documented incoming layout item. The tear plan forwards the engine's reader for destination residents, but the incoming item reads the ContainerHost registry, which is empty in a headless host. The hook receives no natural size even when the engine has a measurement for that exact source pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: source measurement bypasses the drag engine's measurement provider
- confidence: sure

## Float placement can mix viewport and measurements from different hosts
- where: src/tear.ts:378 (projectFloatDestination)
- scenario: Attach two ContainerHosts to one parent, with a resident measured at different widths in their two views. The first host has a viewport and the most recently attached host has measured the resident before its viewport is set. An imperative float chooses the first host's viewport and child filter, but seeds the destination strategy with the second host's natural width. A strategy that places the arrival next to that resident chooses a corner inconsistent with the measured host's layout. The chosen host's measurements should take precedence.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: line
- cause: destination host selection is bypassed for natural sizes
- confidence: sure

## Float preflight can reject a resize that the committed move would never make
- where: src/tear.ts:296 (floatNode)
- scenario: Use a custom float strategy whose initial state records which child comes first, and whose `place` emits a placement size only for that child. With unpersisted state, a resize-locked pane first in a two-pane row, and an imperative same-parent float, the initial evaluation sees the pane first and throws. A same-parent move appends it before the committed evaluation, which would emit only a position patch and leave its size alone. The lock decision should use the patch for the actual destination order.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: validation seeds a different row order from the commit
- confidence: sure

## Files read

src/tear.ts

<!-- done: 4 findings, files read: 1 -->
