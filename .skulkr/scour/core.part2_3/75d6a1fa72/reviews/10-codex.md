## Destination focus geometry leaves motion-path transforms out
- where: src/view-dom.ts:511 (placementTransform)
- scenario: A positioned pane slot has offset-path: path("M 0 0 L 0 100") and offset-distance: 50%, with the default offset-rotate: auto. The next placement's projected bounds used by focus scrolling omit the path's 50px displacement and quarter turn. Adding a regular transform to the same slot makes the helper return a transform, but the path's displacement and rotation are still missing.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: destination projection omits the motion-path transform
- confidence: sure

## Calculated percentage translations shift predicted pane bounds to the wrong position
- where: src/view-dom.ts:559 (placementTransform)
- scenario: A pane slot uses translate: calc(50% + 10px) 0px. For a 200px destination pane, the x displacement is 110px. Splitting the computed value on whitespace hands along() the token calc(50%, which becomes zero, so the focus scroll projection uses the untranslated position.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: CSS length-percentage expressions parsed as single numeric tokens
- confidence: sure

## Mixed percentage and pixel path distances measure the wrong tangent
- where: src/view-dom.ts:379 (pathDirection)
- scenario: A drop target follows offset-path: path("M 0 0 L 100 0 L 100 100") with offset-distance: calc(50% + 20px) and automatic rotation. The target is 120px along the path, on its vertical leg. Parsing the computed calc() as a float falls back to 0, so the pointer mapping uses the horizontal leg's orientation.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: mixed CSS length-percentage treated as a plain number
- confidence: sure

## A missing path tangent also discards the explicit offset rotation
- where: src/view-dom.ts:397 (motionRotation)
- scenario: A drop target drawn with offset-path: circle(30px) and offset-rotate: auto 30deg has a 30-degree author-supplied turn on top of its path tangent. Even under the helper's fallback to an unknown tangent of zero, that explicit 30 degrees should contribute to the pointer mapping. Returning identity discards it.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: line
- cause: early fallback skips the parsed rotation
- confidence: sure

## Projected pane transforms use the border box for content-box percentages
- where: src/view-dom.ts:567 (placementTransform)
- scenario: A pane's placement slot has a 200px border box, 20px padding on each side, transform-box: content-box, and translate: 50% 0px. The browser offsets it by 80px, half of the 160px content width. The focus geometry publishes a 100px offset because it always resolves percentages against the placement width.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: transform reference box ignored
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
