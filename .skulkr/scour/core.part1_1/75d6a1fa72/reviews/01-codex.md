## Element frame measurement reads the DOM from a core module
- where: src/element-frame.ts:96 (elementFrame)
- scenario: Measuring a drag target or flow child reads its bounding rect, scroll offsets, and client metrics in a core file. The project reserves these reads for DOM adapters so the core geometry can run on plain inputs.
- evidence: read
- severity: medium
- fix: src/element-frame-dom.ts, src/dnd/DragController.ts, src/react/container/flow.tsx, other element-frame importers
- size: design
- cause: DOM measurement and frame conversion live in the same core module
- confidence: sure

## Pointer cancellation overwrites a resize made between drag steps
- where: src/drag-log.ts:42 (note)
- scenario: A strip seam drag writes a pane width from 100 to 120. The app calls patchPlacement to set that pane to 150 during the press. Another pointer move starts from 150 and writes 160. Canceling matches 160 and restores 100, discarding the app's 150. The rollback baseline should advance when a step starts from a value different from the gesture's last write.
- evidence: read
- severity: medium
- size: function
- cause: merging writes ignores an intervening change
- confidence: sure

## Canceling a controlled resize reverts a newer owner update
- where: src/drag-log.ts:150 (undoDrag)
- scenario: A controlled Panel accepts a gesture's width proposal of 120, then its owner supplies width 150 before pointer cancellation. The cancellation sends the original width back through onPlacementChange even though the last gesture proposal is no longer current. The 150 should survive.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: a pane-wide handoff flag bypasses cancellation's value ownership check
- confidence: sure

## Drag cancellation leaves scalar strategy config changes applied
- where: src/drag-log.ts:81 (logConfig)
- scenario: A custom layout strategy uses a number as its config and its resize affordance increments that number through updateContainerConfig. The dispatch records a config change but logConfig skips it, so pointer cancellation leaves the new config and layout in place. The original scalar should be restored while the gesture still owns the written value.
- evidence: read
- severity: medium
- size: design
- cause: the rollback log only represents record-to-record config changes
- confidence: sure

## Canceling a grid seam leaves its changed columns after an independent row update
- where: src/drag-log.ts:162 (undoDrag)
- scenario: Drag a grid column seam, then update only the row tracks while the pointer is still down, preserving the new columns in the tracks object. Cancel before another pointer move. The whole tracks value differs from the logged value, so the changed columns stay too. Cancellation should restore the old columns and keep the app's new rows.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: rollback tracks ownership at the enclosing config key
- confidence: sure

## Collapse policy sees the departed active tab during focus projection
- where: src/collapse.ts:176 (projectCollapseNodes)
- scenario: A stack has active tab A followed by empty container E, with next-tab fallback. A collapse policy opens E when its parent's config names E as active. When focus succession projects removing A, showing.ts supplies the parent's already-filtered order, so projection sees no slot to remove and does not select E in the config exposed to the policy. Projected layout can keep E collapsed even though the committed fallback selects and opens it.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: fallback projection relies on the predeparture slot still being present
- confidence: sure

## Projected unsplit keeps an unclamped desktop position
- where: src/drop-departure.ts:100 (projectPromotion)
- scenario: A 1000px-wide desktop uses clamp all. An auto-unsplit group with preferred width 200 has explicit x 900 and draws at x 800. Move one child out, leaving a survivor with preferred width 100. The projection copies x 900, so the narrower survivor can draw there. The actual slot transfer calls the desktop float placement hook with the outgoing group's rendered position and writes x 800. The projected survivor should inherit that same position.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/tear/wrap.ts
- size: design
- cause: promotion projection copies placement without running float slot transfer
- confidence: sure

## SVG frame scale disagrees with its coordinate conversions
- where: src/element-frame.ts:102 (elementFrame)
- scenario: Measure an SVG with a 100 by 100 viewBox drawn at 200 by 200 inside an untransformed HTML parent. The frame's matrix maps one layout unit to two screen pixels, but scale reports one because measuredScale uses the HTML ancestor. A caller using the documented pixels-per-layout-pixel field computes half the screen distance returned by toScreen.
- evidence: read
- severity: low
- size: line
- cause: SVG frame scale is taken from the HTML ancestor
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 8 findings, files read: 8 -->
