## Predicted pane geometry drops calculated CSS translations
- where: src/view-dom.ts:494 (along), src/view-dom.ts:506 (placementTransform)
- scenario: Style a pane's placement box with `translate: calc(50% + 8px) 0`. The computed value retains mixed units. Splitting it at whitespace and applying parseFloat gives zero for the first component and reads the next token as the second component. For a 100 px destination pane the projected focus bounds should be translated 58 px horizontally.
- evidence: read
- severity: medium
- size: function
- cause: whitespace tokenization and parseFloat on a CSS length-percentage expression
- confidence: sure

## A pane's motion path is missing from its predicted destination bounds
- where: src/view-dom.ts:506 (placementTransform)
- scenario: Apply `offset-path: path("M 0 0 L 0 100")`, `offset-distance: 50%` and `offset-rotate: auto` to a pane's placement box. Measurement through linearTransform sees the path's quarter-turn. When focus geometry projects a strategy placement via placementScroll, placementTransform returns undefined, losing both the path offset and the turn.
- evidence: read
- severity: medium
- size: function
- cause: destination transform omits CSS motion paths
- confidence: sure

## Auto-rotation treats basic-shape motion paths as unturned
- where: src/view-dom.ts:391 (motionRotation)
- scenario: Put a drop surface on an `offset-path: circle(50%)` with `offset-rotate: auto 30deg`. The browser rotates it by the circle's tangent plus 30°, while pathDirection cannot read a circle and motionRotation returns identity. Pointer mapping uses the wrong axes for the drawn surface.
- evidence: read
- severity: low
- size: function
- cause: tangent resolution only handles ray() and path()
- confidence: sure

## Destination bounds reuse the current width for percentage translations in transform
- where: src/view-dom.ts:525 (placementTransform)
- scenario: A 100 px pane uses `transform: translateX(50%)`, and the strategy's destination placement widens it to 200 px. Computed CSS supplies a matrix with a 50 px translation from the currently drawn box. The predicted destination is shifted by 50 px, though the same CSS shifts the resized pane by 100 px.
- evidence: read
- severity: medium
- size: function
- cause: computed transform matrix already resolved percentages against the source box
- confidence: sure

## A resized pane can rotate around its old center in predicted focus bounds
- where: src/view-dom.ts:553 (placementTransform)
- scenario: On a browser without computedStyleMap, predict a 200-by-100 px placement for a currently 100-by-100 px pane with `transform: rotate(90deg)` and the default centered origin. The CSSOM fallback supplies the current 50-by-50 px origin. The destination rotates about that point instead of 100-by-50 px, shifting its predicted bounds from the drawn bounds.
- evidence: read
- severity: medium
- size: function
- cause: CSSOM fallback resolves transform-origin against the source box
- confidence: sure

## A motion-path distance combining pixels and percentages is measured at the path start
- where: src/view-dom.ts:379 (pathDirection)
- scenario: Use `offset-distance: calc(50% + 10px)` with a curved `path()` and automatic rotation. The computed expression needs the path length to resolve. parseFloat reads no number at the start of the expression and falls back to zero, so the pointer frame uses the tangent at the start rather than the tangent where the element is drawn.
- evidence: read
- severity: low
- size: function
- cause: unresolved CSS length-percentage parsed as a simple number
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

<!-- done: 6 findings, files read: 10 -->
