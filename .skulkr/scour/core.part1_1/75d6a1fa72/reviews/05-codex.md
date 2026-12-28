## Canceling a seam drag can erase a host update made between samples
- where: src/drag-log.ts:44 (note)
- scenario: A strip seam drag changes a pane from 100px to 120px. The host writes 140px while the drag is active, then the next pointer sample changes it to 150px. Escape sees the drag's last 150px and restores 100px. It should restore the host's 140px, which the last drag write replaced. The same merge rule affects grid track config, and the state and workspace-size logs likewise keep the initial baseline across intervening writes.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: merging samples ignores a discontinuity between the last written value and the next sample's baseline
- confidence: sure

## Canceling a resize leaves scalar strategy config changed
- where: src/drag-log.ts:82 (logConfig)
- scenario: A custom strategy uses a number as its container config and updates it through updateContainerConfig from its resize affordance, changing 100 to 120. ContainerHost detects the config write and logs the step, but logConfig drops both values. Escape leaves 120 instead of restoring 100. Store explicitly supports non-object config replacement.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: design
- cause: the undo log represents config changes only as per-key object patches
- confidence: sure

## Canceling a resize can overwrite a newer controlled placement
- where: src/drag-log.ts:150 (undoDrag)
- scenario: A controlled strip pane's owner applies a drag proposal changing its size from 100px to 120px, then applies an independent update to 140px before Escape. The cancellation sends the owner a 100px proposal because handedOff bypasses the current-value check. The newer 140px belongs to the owner under undoDrag's stated contract and should survive.
- evidence: read
- severity: medium
- fix: src/drag-log.ts, src/container-host/placement.ts
- size: design
- cause: a pane-wide handoff flag bypasses conflict detection for every placement key
- confidence: sure

## Collapse projection reseeds a strategy whose persisted state is null
- where: src/collapse.ts:267 (replacementRename)
- scenario: A custom strategy seeds an object and uses null as an explicit reset state. Its renameChild returns a config patch only in the seeded state. An auto-unsplit under that strategy passes the initial object to renameChild in the collapse projection, so the policy sees the patch. The committed unsplit uses captureRow, which preserves stored null, so the same collapse policy sees the original config.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: nullish fallback conflates valid null state with uninitialized state
- confidence: sure

## Projected promotion reads the live float parent of a published group
- where: src/drop-departure.ts:104 (projectPromotion)
- scenario: Publish a floated two-pane auto-unsplit group with a recorded size in a throttled store, then move the whole group to a tiled parent without flushing. Project a departure in the published tree, where the group still occupies its float slot. recordedFloatSize consults floatContext against truth, finds the current tiled parent, and returns undefined. The projected survivor loses the float size record and the slot's preferred size even though the published parent and group still describe that slot.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/tear/wrap.ts, src/tear/hosts.ts
- size: function
- cause: float context ignores the record view used by departure projection
- confidence: sure

## An axis-aligned SVG frame reports a different scale from its coordinate conversions
- where: src/element-frame.ts:102 (elementFrame)
- scenario: Put an SVG with a 100×100 viewBox in a 200×200 CSS box inside an untransformed HTML wrapper. The native SVG matrix and toLayoutDelta convert 20 screen pixels to 10 layout units, but scale reports the HTML wrapper's gain of 1. A caller using the documented screen-pixels-per-layout-pixel scale converts the same delta to 20. A reflection in an SVG group can also be missing from the reported scale.
- evidence: read
- severity: medium
- fix: src/element-frame.ts
- size: line
- cause: scale ignores the native SVG frame used by the conversions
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

<!-- done: 6 findings, files read: 8 -->
