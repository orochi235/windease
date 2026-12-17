## Two workspace seams between the same roots can dispatch to the wrong axis
- where: src/workspace.ts:81 (seamId)
- scenario: A host places two roots diagonally with overlapping projections on both axes and declares both an x seam and a y seam between them → both handles have the same ID. Dispatch of the y handle looks up the x seam first and reads dx, so a vertical-only drag does nothing. Bury validation also resolves the first seam.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: seam identity omits axis
- confidence: sure

## Adding one root clip removes the handle for a root resized to zero
- where: src/workspace.ts:342 (workspaceAffordanceClip)
- scenario: In the public workspace API, drag a visible zero-floor sidebar down to width 0 and measure it at width 0 with its height intact. Give only its neighbor a clip that exposes the neighbor's full facing edge, as when only that neighbor sits in an overflow frame → the omitted clip falls back to the sidebar's zero-width box. The early return prevents the two facing edges from being bridged and the seam disappears, so the host can no longer drag the sidebar open. The same zero-sized root gets a usable seam when clips are omitted.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: collapsed root treated as a fully clipped edge
- confidence: sure

## A zero-width box loses its ancestor CSS zoom when mapping pointer coordinates
- where: src/view-dom.ts:135 (measuredScale)
- scenario: A 0×30 CSS-pixel divider target inside `zoom: 2` has a measured screen box 0×60. The collapsed-axis fallback returns x scale 1 and the measured y scale is 2. A pointer 20 screen pixels from the divider's origin maps to x=20 instead of x=10. A zero-width box inside `scale: 2` maps that same change correctly because the fallback sees the transform matrix.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: function
- cause: collapsed-axis fallback omits CSS zoom
- confidence: sure

## An offset SVG drop box maps its visible origin to a nonzero layout point
- where: src/view-dom.ts:277 (elementTransform)
- scenario: Register an SVG `<rect x="40" y="30" width="100" height="60">` as a target for tearing a tab into a floating container. With a 1:1 viewBox, a cursor ten pixels inside the visible box maps to (50, 40) through the native CTM. The target extent is 100×60 and the drop should use (10, 10) relative to that box, so the new pane lands offset from the cursor.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: function
- cause: SVG user-space origin substituted for the measured box origin
- confidence: sure

## Rollback snapshots skip pending publication for removed nodes
- where: src/test-utils/store-state.ts:38 (captureStoreState)
- scenario: Publish a node in a store with a nonzero notify window, unregister it, and capture state before the next flush. The old node is still in the published map and `getPending(id)` describes its removal, but the snapshot has no pending entry for it because the ID has already left truth. A rollback check using this snapshot can miss a change to the removal's pending state.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts, src/throttle/publisher/Publisher.ts
- size: function
- cause: pending publication enumerated from truth IDs
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 7 -->
