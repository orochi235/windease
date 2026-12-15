## Restoring a preexisting emit spy silently stops an active recorder
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Follow the test that spies on emit before creating its first recorder, but restore the spy while that recorder is still active. The next registration goes straight to the prototype emitter and is missing from the log. Capture resumes only if another recorder is created.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: capture depends on a method overwritten by spy restoration
- confidence: sure

## Importing core tracing reads browser storage
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Load the core on a browser page without an environment override or explicit global trace setting. Module initialization reads the page's localStorage even when the consumer only uses headless store or layout APIs. Browser trace configuration needs to live in a DOM adapter to preserve the core boundary.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: browser configuration loaded by core module initialization
- confidence: sure

## Rotated content uses a different coordinate map for rectangles and points
- where: src/view-dom.ts:319 (contentRectMapper)
- scenario: Put a workspace under `rotate(90deg)` and use a 200 × 100 wrapper. Its screen bounds are 100 × 200. The mapper divides by the guessed scales 0.5 and 2 without exchanging the axes, so horizontally adjacent roots measure as vertically stacked and the horizontal seam can disappear. Point conversion already uses the inverse composed matrix. Rectangle conversion needs a corresponding transform-aware path.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/Container.tsx
- size: design
- cause: axis-aligned rectangle conversion in rotated coordinate space
- confidence: sure

## Transform composition applies CSS transforms the browser ignores on inline wrappers
- where: src/view-dom.ts:179 (linearTransform)
- scenario: Wrap an inline-block layout shell in an ordinary inline span with `transform: rotate(90deg)`. The browser leaves the span and shell unrotated because a non-replaced inline box is not transformable. The transform composer includes the span's computed rotation anyway, so pointer coordinates and published pane geometry are rotated despite the rendered shell staying upright.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed transform treated as an applied transform
- confidence: sure

## Nested 3D turns lose cross-axis terms before pointer and focus projection
- where: src/view-dom.ts:189 (linearTransform)
- scenario: Put a layout shell with `rotateX(45deg)` inside an ancestor with `rotateY(60deg)` and `transform-style: preserve-3d`. A delta along the shell's local y axis has screen x motion because the inner turn creates depth and the outer turn projects that depth onto x. The composer drops depth at each level and produces a diagonal map. A bounding box can recover the total width but cannot recover which local axis contributes to it, so pointer inversion and pane focus bounds are wrong.
- evidence: read
- severity: low
- fix:
- size: design
- cause: 3D matrices reduced to 2D before composition
- confidence: sure

## Seams on different axes can share an ID and dispatch to the wrong seam
- where: src/workspace.ts:81 (seamId)
- scenario: A host positions two overlapping root panels with one offset down and right from the other, and declares an x seam for width and a y seam for height for the pair. Both pass the measured cross-overlap check and receive the same ID. Dragging the y handle with a dy-only event finds the earlier x declaration and writes nothing. Bury revalidation also resolves both handles to the first declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam identity omits the axis
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent at the frozen commit. The replacement modules under `src/throttle/` were outside the listed scope.

<!-- done: 6 findings, files read: 6 -->
