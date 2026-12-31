## An ancestor's clip-path rejects pointer tracking inside a top-layer dialog
- where: src/clip-box.ts:193 (pointInVisibleBox)
- scenario: Open a modal dialog with `showModal()` inside an element with `clip-path: inset(0 50% 0 0)` and track the pointer in a container inside the dialog. The dialog can be visible and interactive beyond that ancestor's clip because it is in the top layer. The ancestor traversal exposes `aboveTopLayer`, but the shape check runs anyway and rejects a point there.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: shape clipping ignores the top-layer boundary
- confidence: sure

## Box pointer tracking ignores the observed element's own clip-path
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Give a 200px-wide container `clip-path: inset(0 50% 0 0)` and enable `observePointer(el)`. A document pointermove 150px from its left edge still feeds that point to layout. The border-box check passes and the shape checks cover only ancestors. The pointer should be absent beyond the visible 100px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shape clipping starts at the parent
- confidence: sure

## SVG view-box clips use the graphics group's own dimensions
- where: src/clip-box.ts:115 (shapeReference)
- scenario: Put a 100-unit-wide rectangle starting at x=10 in an SVG group inside a 200-unit-wide SVG viewBox, set the group's `clip-path: inset(0 50% 0 0) view-box`, and observe the pointer on the rectangle. The right clip edge is x=100 in SVG user coordinates. The code uses the group's own geometry instead, yielding x=60, and rejects a pointer at x=75 on the visible rectangle.
- evidence: read
- severity: low
- fix: src/view-dom.ts, src/react/workspace-measure.ts
- size: function
- cause: view-box falls back to the element's own border geometry
- confidence: likely

## Projected departures drop the visible viewport for floating anchors
- where: src/collapse.ts:365 (projectedDepartureState)
- scenario: In a scrolled floating container, anchor a floating pane to a sticky tile and remove that tile in a drop that projects the source container's departure. The floating strategy preserves the anchor's displayed coordinates by consulting `DepartureLayout.layoutViewport`. The default projection omits it, so projected state records coordinates based on the unstuck tile. The committed hook gets the scrolled viewport and records the sticky position instead. A collapse policy reading that state through `getNode` can therefore answer differently during drop preflight and after commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure projection omits the host's visible layout rectangle
- confidence: sure

## Destination geometry loses mixed percentage translations using CSS round()
- where: src/css-length.ts:49 (cssLength)
- scenario: Use `translate: round(nearest, 50%, 10px)` on a pane whose destination width is 170px. CSS keeps the math expression until the width is available. The destination transform reader passes it to this parser, which returns undefined for round(), and uses a zero translation instead of 90px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination length parser lacks round()
- confidence: likely

## A visibility-hidden container still feeds pointer coordinates to layout
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Temporarily hide a container with `visibility: hidden` while keeping it mounted with pointer tracking enabled. Its border rect stays in place, and a document pointermove over that rect still updates the strategy's pointer. The box is invisible and should yield an absent pointer. The same happens when the container inherits hidden visibility from an ancestor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the observed box's computed visibility is unchecked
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

<!-- done: 6 findings, files read: 9 -->
