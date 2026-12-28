## A dock that restores only preferred size bypasses the pane’s resize lock
- where: src/tear/dock.ts:57 (prepareDock)
- scenario: Float a tab with a supplied size and no fixed placement size, then set its resize lock while it is floating and dock it. The patch clears bookkeeping keys only, so the resize check passes and docking changes preferredSize. If the same tab originally had a fixed placement size to restore, docking throws LockedError. Both docks restore the pane’s extent, and floatNode already checks that lock when changing preferredSize alone.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts
- size: function
- cause: resize permission only checked through placement keys
- confidence: sure

## A second drag discards the measurement preference of a drag that is still active
- where: src/tear/hosts.ts:79 (preferDragMeasurements)
- scenario: Mount two drag controllers on one store, with different host measurements for a source pane. Start a drag in the first controller, then start and cancel an independent drag in the second. The first drag can remain active, but measuredSize now falls back to the newest measured host instead of the first drag’s source view. Starting a drag in a different parent also immediately suppresses the first parent’s preference.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: design
- cause: single per-store drag measurement slot
- confidence: likely

## Wrapping a floating pane can give the wrapper a different size from its slot
- where: src/tear/wrap.ts:27 (wrapSize)
- scenario: Give a pane a valid preferred size of 300 × 200 and a fixed placement size of 120 × 90, then float it into floatingStrategy without supplying an explicit tear size. It draws at 300 × 200 because that strategy prefers the hint over the fixed size. Stack another pane onto it to make a wrapper. The captured wrapper size comes from itemSize, which prefers the fixed size, so the wrapper acquires a 120 × 90 preferred size and shrinks the slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic item sizing takes precedence over the float strategy’s sizing
- confidence: sure

## Docking out of a wrapped desktop carries the zoomed extent into the tab
- where: src/tear/metadata.ts:37 (dockPlacementFor)
- scenario: Use a desktop under pageStrategy or Warp, zoom a window, then dock it into a stack. Both wrappers forward the float hook but the wrapper object lacks the desktop marker. Docking clears x and y while leaving zoomRecord and the viewport-sized placement.size. An unwrapped desktop clears the record and restores the previous fixed size. The same detection also skips unzooming when floatNode repositions the wrapped window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/page/strategy.ts, src/layout/warp/compose.ts, src/tear/float.ts
- size: design
- cause: cleanup checks an outer strategy marker that the wrappers drop
- confidence: sure

## Programmatic docking cannot put a floating pane back into the stack in its own container
- where: src/tear/dock.ts:46 (prepareDock)
- scenario: Use floatingStrategy(stackStrategy), float one of its tabs in place with floatNode, then call dockNode with the same parent ID and the floating strategy as from. The common-parent shortcut drops the cleanup, so the pane reorders while remaining in the floating layer with its saved position and tear sizing. The internal stack-arrival path already supports docking in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: in-place docking requires an internal stack-arrival flag
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 5 findings, files read: 7 -->
