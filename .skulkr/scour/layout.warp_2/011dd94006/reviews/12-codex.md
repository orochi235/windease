## Reordering explicitly placed grid cells can move a tilted column divider
- where: src/layout/warp/map-result.ts:351 (gridBandOwner)
- scenario: Give a two-column grid a tracked column boundary at x=100. Place a two-row-spanning cell explicitly on the left and one cell per row explicitly on the right, with 100px rows in a 400px-tall viewport. Apply tilt: 1. The upper band overlaps the top-right and left cells equally and touches both at the same flat x. Reversing their input order leaves all cells in their explicit slots but switches the divider's projection from the spanning cell's near edge at y=200 to the top-right cell's near edge at y=100. With vanishX=200 the divider center jumps from about x=133 to x=143. Its position should be stable while the cells and their geometry stay fixed.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: geometric owner ties resolved by child order
- confidence: sure

## A warped reveal handle can freeze apart from the pane that carries it
- where: src/layout/warp/map-result.ts:187 (mapResult)
- scenario: In a horizontal scrolling strip with no gap, neighbor resizing and hide overshoot, hide the middle pane between a 100px-square nonsticky pane and a 200px-square sticky pane. Use crossAlign: 'start' and tilt. The reveal lies just inside the sticky pane, so stickTo makes it sticky, but mapResult projects its frame through the preceding 100px pane. It then derives the sticky inset through a different path using the frozen pane's group. The reveal has the shorter pane's perspective scale and cross-axis position even while it is frozen on the taller pane. It should use the frozen surface's frame once attached to that surface.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal geometry anchor and sticky owner disagree
- confidence: sure

## Equal pane-attached channel rectangles can send a hidden child's header to the wrong pane
- where: src/layout/warp/map-result.ts:288 (mapResult)
- scenario: A custom strategy publishes two visible pane bodies at different depths, each with its own withheld tab. It declares a shared header channel using enclosing: { pane: true }. If the two headers have the same flat rectangle, such as overlapping groups with a header drawn in the same rail, the owner map keeps only the last visible body for that rectangle. Under tilt, one withheld tab's header is mapped using the other group's depth and no longer matches the header geometry of its own visible body. Distinct explicit owners should survive equal rectangles. The channel type currently provides no way to specify the owner of a withheld tab.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/stack.ts
- size: design
- cause: rectangle coordinates used as pane identity
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
