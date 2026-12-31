## Stacking onto a hidden zoom target activates its dormant zoom
- where: src/layout/zoom.ts:23 (renamedZoom)
- scenario: Set a strip's zoom to pane A, hide A, then call store.stackNodes with a visible source and A as the target while pane B remains visible in the strip. The strip is unzoomed while A is hidden. Slot replacement puts A back in the rename input alongside its hidden marker. The helper checks only collapse, so it points zoom at the new visible stack and withholds B. Replacing a hidden target should leave the zoom dormant, as replacing a collapsed target does.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/layout/stack.ts
- size: function
- cause: hidden markers omitted from the zoom-transfer decision
- confidence: sure

## Warp's public module promises channel rectangle projection for custom passes
- where: src/layout/warp.ts:13 (warp)
- scenario: Wrap a stack with a custom Pass that translates every placement by 20 pixels and supplies the inverse translation. A host following the module documentation reads bandX and tabX from the result, but they retain their flat positions. The composer invokes apply and uses its result directly. Built-in moving passes map the declared channel rectangles themselves, and a custom moving pass has to do the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: built-in pass behavior described as a guarantee of composition
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 2 findings, files read: 3 -->
