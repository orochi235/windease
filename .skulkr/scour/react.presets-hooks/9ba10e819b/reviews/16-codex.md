## Removing a layout-only duplicate can erase a surviving root's geometry
- where: src/react/focus/usePublishGeometry.ts:123 (usePublishGeometry)
- scenario: Mount two Containers for the same root under one GeometryProvider, with the second mounted conditionally and without chrome. The second writes the root rect but no child rects. Remove it with a local toggle that leaves the first Container mounted. The root cleanup deletes the shared entry, and child cleanup schedules no refresh because it had no entries to delete. The surviving root should still have a rect after teardown, but rectOf(root) returns null until something else triggers measurement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: root cleanup skips the surviving-renderer refresh
- confidence: sure

## A duplicate renderer can leave its geometry behind after it stops drawing a child
- where: src/react/focus/usePublishGeometry.ts:261 (usePublishGeometry)
- scenario: Render the same root twice at different screen positions. The second Container wins publication for a child. Change its chrome map to stop rendering that child while it stays mounted and the first Container keeps rendering the child. The second publisher deletes the child entry, but the first subscribes only to the root entry and no surviving-renderer refresh is scheduled. rectOf(child) returns null despite the first renderer still placing it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: losing a placement skips the surviving-renderer refresh
- confidence: sure

## Scrolling inside a placed container leaves direct pane coordinates at their original slots
- where: src/react/focus/usePublishGeometry.ts:240 (usePublishGeometry)
- scenario: A strategy-backed Zone renders direct Panel children inside a positioned overflow wrapper within the zone, with the wrapper's origin aligned with the zone and a tall spacer that makes it scroll. Scroll that wrapper by 40 px. The scroll listener refreshes the registry, but the zone projects its direct panels from its own stationary box and unchanged layout scroll. A leaf panel has no child-layout publisher to correct its rect, so arrow navigation compares its old y coordinate against other panes' current positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant scroll correction applies only to a nested publisher's child projection
- confidence: sure

## Hidden roots with fixed viewports still publish geometry for undrawn panes
- where: src/react/focus/usePublishGeometry.ts:166 (usePublishGeometry)
- scenario: Render a strategy-backed root Zone with a fixed viewport and a visible Panel, then toggle the Zone's hidden prop. PresetShell hides the root box and preserves the children. The layout host keeps its fixed viewport and the panel's placement. The geometry hook writes a zero-sized root rect and continues publishing a positive-sized panel rect even though the panel has no rendered box. A caller of useGeometrySource().rectOf(panelId) still gets coordinates for the hidden panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: publication ignores the root's hidden lifecycle
- confidence: sure

The listed path `src/react/presets.tsx` is absent at the frozen commit. Commit `4bf2f1c9` split it into the `src/react/presets/` directory. The replacement files were consulted only for caller context.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 4 findings, files read: 4 -->
