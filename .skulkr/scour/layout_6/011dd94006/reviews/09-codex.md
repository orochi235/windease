## Warp’s public documentation promises channel projection that custom passes must perform themselves
- where: src/layout/warp.ts:12 (warp)
- scenario: Wrap a stack with a top tab band in a custom Pass that shifts every placement down 24 px, supplies the inverse, and spreads the rest of the result. The body moves down while bandY and tabY stay at their original coordinates. A host following the module documentation draws the tabs in the wrong place because warp does not project those channels on the pass’s behalf.
- evidence: read
- severity: low
- fix: src/layout/warp/pass.ts
- size: line
- cause: The module attributes built-in pass behavior to warp composition.
- confidence: sure

## Files read
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts
<!-- done: 1 findings, files read: 3 -->
