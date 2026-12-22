## Docking a zoomed window keeps the desktop's maximized extent as the tab's fixed size
- where: src/tear/metadata.ts:35 (dockPlacementFor)
- scenario: Give a tab an original fixed size, tear it onto a desktop with an explicit size, then use the desktop Zoom control. Dock it into a stack while zoomed. Zoom writes the desktop-sized placement.size alongside zoomRecord. Docking removes x and y, but treats the zoom size as a later manual resize and skips restoration of the original fixed size. The zoom record also survives with no matching coordinates. A subsequent programmatic float without a size override draws the pane at the former desktop's maximized extent.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop-controls.ts, src/tear/float.ts
- size: function
- cause: temporary zoom size mistaken for a persistent resize
- confidence: sure

## An unsized refloat can leave a strategy-owned size on the docked tab
- where: src/tear/metadata.ts:17 (floatWrittenKeys)
- scenario: Use a custom FloatHook that declares size and returns a snapped extent in placement.size. First float the pane with an explicit tear size, then call floatNode again in the same container without a size so the strategy can choose the extent. The second float writes the strategy's placement.size beside the old size record. Docking mistakes that size for a consumer resize and leaves it on the tab instead of clearing the strategy's key and restoring the original extent.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: size ownership inferred from coexistence with a tear record
- confidence: sure

## Float slot replacement can use a stale pane size after a desktop resize
- where: src/tear/wrap.ts:27 (wrapSize)
- scenario: Tear a desktop pane at 300×200 and resize it to 500×300 with the desktop edge handle. The resize writes placement.size and leaves the tear preferredSize and record in place. When the pane is wrapped, wrapSize returns 300×200 and captureSlot assigns that to the wrapper's preferredSize even though itemSize and the drawn slot are 500×300. Clear the wrapper's fixed size to return it to automatic sizing and it snaps to the original tear extent.
- evidence: read
- severity: low
- fix: src/store/replace-slot.ts
- size: line
- cause: recorded tear size takes precedence over a newer fixed size
- confidence: likely

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts
<!-- done: 3 findings, files read: 7 -->
