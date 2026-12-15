## Importing core reads browser storage
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import the core entry point in a browser without a trace override. Module initialization checks the window global and reads localStorage even if the consumer never enables tracing. Core imports should leave browser configuration reads to an adapter.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: browser trace initialization in core
- confidence: sure

## A second emit spy can silently disable event recording
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Follow the spy-before-recorder sequence in src/test-utils/record-events.test.ts. After stopping the recorder and restoring the spy, install a fresh `vi.spyOn(store.events, 'emit')` before the next recorder. The WeakMap still has a set and the new spy differs from the prototype method, so the helper leaves the spy wrapping only the original emitter. A subsequent registration reaches the spy and ordinary listeners, but the new recorder's log stays empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: emitter identity check conflates fresh spies and installed forwarding
- confidence: sure

## A quarter-turn corrupts the local bounds of a flow split preview
- where: src/view-dom.ts:319 (contentRectMapper)
- scenario: Split a child in a flow container inside a strip pane turned 90 degrees. The FlowSplitPreview in src/react/Container.tsx converts the measured child bounds through this helper and draws the result inside the turned container. Even for a square container where elementScale returns 1 on each axis, the child's 100 by 40 local box measures 40 by 100 on screen. The helper only subtracts an origin and divides each axis, so it returns the swapped dimensions and a wrong position for the overlay.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: design
- cause: screen bounds mapped with scale only
- confidence: sure

## Perpendicular seams between the same roots share one drag ID
- where: src/workspace.ts:81 (seamId)
- scenario: A CSS workspace has two overlapping root boxes, one offset down and right of the other. Declare both an x and a y seam for that pair to resize the first root's width and height. Both handles have measurable cross overlap and are emitted with the same ID. Dispatch on the y handle looks up the first declaration, so a vertical delta is ignored or its horizontal component resizes the width. Bury revalidation also resolves only the first seam.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: seam identity omits the axis
- confidence: sure

## Drop coordinates round away fractional border insets
- where: src/view-dom.ts:274 (layoutPointIn)
- scenario: At device pixel ratio 2, give a grid drop target a 1.5 CSS pixel border. Its measured screen origin and inverse transform retain the fractional border box, but clientLeft and clientTop are integer DOM metrics. A pointer whose actual content coordinate lies within half a CSS pixel of a grid seam can be reported on the wrong side to the cellAt callback in src/react/dnd/useDropIntentTarget.ts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: integer border metrics mixed with subpixel coordinates
- confidence: sure

## Unapplied inline transforms reverse the direction of affordance drags
- where: src/view-dom.ts:177 (linearTransform)
- scenario: Wrap a rendered affordance in a plain inline span with `transform: scaleX(-1)`, for example a decorated label that shares a class with a block wrapper. The browser does not transform a non-replaced inline box. The transform walk still includes the span's computed reflection, so elementScale gives AffordanceHandle a negative x scale and a rightward pointer movement shrinks the pane on the left.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transform walk includes non-transformable inline boxes
- confidence: sure

<!-- src/throttle.ts is absent from the frozen commit. -->

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
