## Focus geometry uses the old width for percentage translations in transform lists
- where: src/view-dom.ts:525 (placementTransform)
- scenario: A placement slot with `transform: translateX(50%)` goes from 100px wide on screen to a 200px layout placement before the DOM updates. The computed matrix still contains a 50px translation, and the new placement is published with that translation. Once drawn at 200px wide it is translated 100px, so the projected focus box is 50px off.
- evidence: read
- severity: medium
- size: function
- cause: resolved transform matrix comes from the old box
- confidence: sure

## Focus geometry drops mixed percentage and pixel translations
- where: src/view-dom.ts:559 (placementTransform)
- scenario: A slot declares `translate: calc(50% + 8px) 0px`. The browser keeps the mixed length-percentage expression in the computed individual translate. Splitting it at whitespace and parsing the first token as a number yields zero instead of 58px on a 100px box, so projected focus bounds start at the wrong position.
- evidence: read
- severity: medium
- size: function
- cause: whitespace splitting and scalar parsing of a CSS calculation
- confidence: sure

## Focus geometry omits the placement slot’s motion path
- where: src/view-dom.ts:514 (placementTransform)
- scenario: A slot uses `offset-path: path('M 0 0 L 0 100')` with `offset-distance: 50%` and default auto rotation. Its parent’s placement projection omits the slot’s offset and 90-degree turn. Measuring the slot through `linearTransform` instead includes the turn, so the projected focus bounds and the actual drawn bounds disagree.
- evidence: read
- severity: medium
- size: function
- cause: placement projection skips offset transforms
- confidence: sure

## Motion-path geometry discards an explicit rotation when it cannot read the path
- where: src/view-dom.ts:399 (motionRotation)
- scenario: A drop target uses `offset-path: circle(80px)` and `offset-rotate: auto 30deg`. Circle paths have no reader here, so the fallback drops even the known 30-degree component. Changing only the declaration to `offset-rotate: 30deg` applies the angle, although both declarations request that same explicit rotation in addition to their respective automatic behavior.
- evidence: read
- severity: low
- size: line
- cause: unread path direction replaces the entire rotation
- confidence: sure

## A mixed offset-distance puts the measured motion-path turn on the wrong segment
- where: src/view-dom.ts:379 (pathDirection)
- scenario: A drop target follows `path('M 0 0 L 100 0 L 100 100')` with `offset-distance: calc(50% + 10px)` and automatic rotation. Its drawn distance is 110px on the vertical segment. The geometry adapter parses the computed calculation as zero and uses the horizontal starting tangent, so inverse hit geometry uses the wrong axes.
- evidence: read
- severity: low
- size: function
- cause: distance parsing only handles a bare number or percentage
- confidence: sure

## A nested SVG viewport can be measured using an attribute its CSS overrides
- where: src/view-dom.ts:654 (ownBox)
- scenario: A nested SVG has `width="100"` and `style="width: 50%"` inside a rotated 400-user-unit viewport. When computed style retains the percentage, the helper uses the 100-unit base attribute even though CSS draws the nested viewport 200 units wide. It then reconstructs the wrong origin and size from the screen center, so hit-testing can exclude the outer quarters of the drawn viewport.
- evidence: read
- severity: low
- size: function
- cause: unresolved CSS length falls back to an overridden SVG attribute
- confidence: sure

## A replacement trace collector can miss the opening drag decision
- where: src/trace.ts:35 (reconfigure)
- scenario: A test uses `captureTrace('dnd')` during a drag, sees the current hover decision, then starts a second `captureTrace('dnd')` while the drag keeps hovering the same target. `traceChanges` keeps the prior collector’s last message because the effective category stayed enabled, so the new collector gets no line establishing the current decision even as the drag asks it again.
- evidence: read
- severity: low
- size: function
- cause: change deduplication survives a change of destination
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

<!-- done: 7 findings, files read: 10 -->
