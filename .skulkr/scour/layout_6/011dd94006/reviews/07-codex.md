## Ignoring channels loses tab geometry in a warped stack
- where: src/layout/warp.ts:11 (warp module documentation)
- scenario: A host renders two stacked tabs with `warp(stackStrategy, [tilt({ tilt: 1 })])` and follows the module's advice that every channel can be ignored. The placements map holds only the active body. If the host draws the tabs from the flat `stackBands` helper, they stay in the original frame while the body moves. The projected band and tab rectangles are carried in the `band*` and `tab*` channels, including for the inactive tab. The documentation should distinguish optional visual channels from geometry the inner strategy exposes through channels.
- evidence: read
- severity: low
- fix:
- size: line
- cause: channel contract treats geometry as decoration
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 1 findings, files read: 3 -->
