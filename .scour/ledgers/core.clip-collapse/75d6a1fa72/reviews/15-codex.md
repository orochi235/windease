## A clip-path on the observed element does not limit its pointer hits
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Give the observed container itself `clip-path: inset(0 0 50% 0)` and move over its clipped lower half. The border-box check passes and the shape check visits only ancestors, so the pointer is reported inside a region the container does not draw.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: function
- cause: shape test starts at the parent
- confidence: sure

## SVG clip-path reference boxes discard their local origin and viewport
- where: src/clip-box.ts:99 (shapeReference)
- scenario: Give an SVG group containing a rect at x=100 a `clip-path: inset(0 50% 0 0) fill-box`. Its fill box starts at x=100 in group user coordinates, but the reference starts at x=0, so a container in the visible left half can lose pointer hits. The same helper treats `view-box` as the element's border extent, even when the nearest SVG viewport has a different viewBox.
- evidence: read
- severity: medium
- fix: src/clip-box.ts, src/react/workspace-measure.ts
- size: function
- cause: HTML reference box arithmetic applied to SVG
- confidence: sure

## SVG viewport clip paths can resolve against descendant bounds
- where: src/clip-box.ts:128 (clipsByShape)
- scenario: Put a nested SVG viewport with percentage width and height around a small foreignObject and add `clip-path: inset(0 50% 0 0)` to that viewport. The pointer is mapped to its viewport border frame, but `borderBoxSize` can fall back to the graphics bounding box for its percentage dimensions. The right clip edge then follows the size of the graphics rather than the width of the viewport, rejecting visible hits.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: line
- cause: shape dimensions and point use different frames
- confidence: sure

## Departure projections stop after the first successful host
- where: src/collapse.ts:373 (projectedDepartureState)
- scenario: Attach two ContainerHosts to the same container with different registry implementations of its strategy. When the first depart hook leaves state unchanged and the second removes the departing child's entry, commit calls both hooks and removes the entry. The collapse and focus projections return the first hook's answer and retain the entry.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: returns from the participant loop
- confidence: sure

## Ancestor clip paths still block pointer hits inside top-layer dialogs
- where: src/clip-box.ts:193 (pointInVisibleBox)
- scenario: Open a modal dialog with `showModal()` under a parent clipped to its left half, and observe a container inside the dialog. A point in the dialog outside the parent's clip is visible in the top layer. The ancestor walker identifies that escape, but the pointer check ignores it and applies the parent's shape anyway.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: line
- cause: ignores the top-layer boundary
- confidence: sure

## Hidden containers still receive pointer-driven layout input
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Hide an observed container with `visibility: hidden` while keeping its box in layout. With the default `over: 'box'`, pointer samples over its retained box still reach the strategy even though the container is invisible. Workspace measurement already checks the element's computed visibility.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: line
- cause: computed visibility of the observed element is ignored
- confidence: sure

## Departure projections drop the visible viewport from the strategy context
- where: src/collapse.ts:358 (projectedDepartureState)
- scenario: Scroll a container whose floating pane is anchored to a sticky tiled sibling, then project the sibling's departure. The floating depart hook uses the visible viewport to preserve the pane's displayed location when detaching it. The default projection omits that viewport and detaches at the unstuck position, while the committed host departure supplies it.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: line
- cause: incomplete departure layout context
- confidence: sure

## Percentage-based CSS rounding is lost when mapping individual translations
- where: src/css-length.ts:47 (cssLength)
- scenario: Apply `translate: round(down, 53%, 10px) 0` to a 200px-wide element. The percentage needs its reference box, so the computed value can retain the round expression. The frame reader gets undefined from this parser and substitutes zero for the browser's 100px translation, which can skew composed frame geometry. The CSS length reader used for clip paths already supports round and its strategies.
- evidence: read
- severity: low
- fix: src/css-length.ts, src/react/css-length.ts
- size: function
- cause: partial duplicate CSS math parser
- confidence: likely

## Rotating an empty rectangular clip gives it visible seam bounds
- where: src/clip-path.ts:122 (clipPathBounds)
- scenario: Rotate a workspace ancestor by 30 degrees and set `clip-path: inset(0 50%)` to hide it during a transition. The inset has zero width, but enclosing its rotated vertical line yields positive width and height. The workspace can retain a seam in those bounds even though the CSS clip paints nothing. The `rect` and `xywh` branches also transform degenerate rectangles this way.
- evidence: read
- severity: low
- fix: src/clip-path.ts
- size: function
- cause: transformed bounding box of a zero-area shape
- confidence: sure

## Files read
src/child-slot-projection.ts
src/child-sort.ts
src/clip-box.ts
src/clip-path.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/css-length.ts
<!-- done: 9 findings, files read: 9 -->
