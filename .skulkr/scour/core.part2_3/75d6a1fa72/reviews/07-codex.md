## Path-following rotation averages across nearby corners
- where: src/view-dom.ts:366 (pathDirection)
- scenario: Put a drop target on `path("M 0 0 L 100 0 L 100 100")` with `offset-distance: 99.75px` and `offset-rotate: auto`. The browser places it on the horizontal segment, but the samples at 99.25 and 100.25 straddle the corner and reconstruct a diagonal rotation. Mapping pointer coordinates through that rotation gives the wrong local point.
- evidence: read
- severity: medium
- size: function
- cause: fixed-width tangent sampling crosses segment boundaries
- confidence: sure

## Mixed-unit motion-path distances select the wrong segment
- where: src/view-dom.ts:380 (pathDirection)
- scenario: A target follows `path("M 0 0 L 100 0 L 100 100")` with `offset-distance: calc(50% + 10px)` and automatic rotation. The browser uses 110px and turns the box down the second segment. Parsing the computed calc expression with parseFloat falls back to zero, so the adapter uses the first segment's horizontal direction for pointer mapping.
- evidence: read
- severity: medium
- size: function
- cause: length-percentage expression parsed as a bare number
- confidence: sure

## Focus prediction reuses a percentage transform from the old slot width
- where: src/view-dom.ts:525 (placementTransform)
- scenario: A placement slot with `transform: translateX(50%)` transitions its width from 100px to 200px after a strategy resize. While the width is still near 100px, focus geometry projects the final 200px rectangle with the roughly 50px translation from the in-flight computed matrix. The slot ends up translated 100px when the transition settles, so focus scrolling based on the projected rectangle can leave the destination clipped.
- evidence: read
- severity: medium
- size: function
- cause: resolved transform matrix measured against the old reference box
- confidence: sure

## Focus geometry omits a placement slot's motion path
- where: src/view-dom.ts:514 (placementTransform)
- scenario: Style a placed pane's slot with `offset-path: path("M 0 0 L 100 0")` and `offset-distance: 100%`. The slot is painted 100px downstream, but the focus publisher projects its strategy position without that offset because the slot has no active transform, translate, rotate or scale property. Directional navigation and focus scrolling use the wrong pane position.
- evidence: read
- severity: medium
- size: function
- cause: slot projection excludes the CSS offset transform
- confidence: sure

## Mixed-unit individual translations disappear from published focus geometry
- where: src/view-dom.ts:494 (along)
- scenario: A 200px placement slot uses `translate: calc(50% + 10px) 0px`. The browser moves it 110px right. The adapter coerces the calculated length to zero via parseFloat, so the focus publisher projects the unshifted rectangle for directional navigation and scrolling.
- evidence: read
- severity: medium
- size: function
- cause: length-percentage expression parsed as a bare number
- confidence: sure

## Files read

src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-getter.ts
src/strategy-state.ts
src/tear.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts

<!-- done: 5 findings, files read: 10 -->
