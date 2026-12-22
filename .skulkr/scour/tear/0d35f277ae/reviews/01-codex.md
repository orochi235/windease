## A floating view can override the active nonfloating host during a wrap
- where: src/tear/hosts.ts:158 (floatContext)
- scenario: Attach two measured ContainerHosts to one container, with different registries for the same strategy ID. The older host resolves it to desktop and the newer host resolves it to strip. The normal layout strategy lookup uses the newer host, but wrapping a pane skips it and treats the desktop host as authoritative. The wrap can clear the pane's x/y placement and preserve a desktop position for the wrapper even though the active host lays it out in a strip.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: host selection filters on float support before choosing the host
- confidence: sure

## Wrapping loses a state-backed floating slot when the hook omits release
- where: src/tear/wrap.ts:86 (placeFloatSlot)
- scenario: Use the indexed floating strategy pattern from src/tear.test.ts, where place stores a position under the child ID and layout reads it from state. Omit the optional release hook and have the strategy clean up departed IDs through depart. Stacking onto the floating pane copies its slot placement but never calls place for the wrapper. Depart removes the old position, so the new wrapper has no layout placement and disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot transfer incorrectly requires the optional release hook
- confidence: sure

## Refloating a zoomed desktop window carries its temporary zoom dimensions
- where: src/tear/float.ts:214 (evaluateFloatPlacement)
- scenario: Zoom a desktop window with the built-in Zoom control, then call floatNode to position it at a new corner without a size. Changing x/y invalidates zoomRecord, but the zoom control's temporary placement.size stays in force. The window moves at the old full-viewport size, and the Zoom control can no longer restore the pre-zoom size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop-controls.ts
- size: function
- cause: repositioning invalidates the zoom record without restoring the size it replaced
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 3 findings, files read: 7 -->
