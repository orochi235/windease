## A float can install state for a strategy the destination has already replaced
- where: src/tear/float.ts:117 (floatNode)
- scenario: Float one tab from a two-tab autoUnsplit group into its floating grandparent. During promotion of the other tab, the grandparent’s mounted land hook uses the supplied Store to switch that grandparent to strip. Promotion runs before PLACE_ARRIVAL, so the old floating hook still writes floating placement and floating state into the strip container. The installation check only protects the remembered strategy and viewport after the write. The tear should be refused and rolled back once the destination strategy changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: destination installation checked after placement
- confidence: sure

## Headless float transfers leave other panes attached to a departed snap target
- where: src/tear/departure.ts:21 (prepareRelease)
- scenario: In floating(strip) with snap set to fill, snap a floating pane to a tiled child, then detach the source layout host. Use floatNode with from to float the tiled child into a desktop. The headless release only calls floating's forgetPosition, so the remaining floating pane keeps its fill reference. Moving the tiled child back makes the pane fill it again. With a source host attached, depart clears the reference when the child leaves, so the pane stays at its free position after the child returns.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: float release omits dependent snap cleanup
- confidence: sure

## Docking from a paged or warped desktop keeps the maximized size
- where: src/tear/metadata.ts:37 (dockPlacementFor)
- scenario: Tear a tab into pageStrategy(desktopStrategy()) or warp(desktopStrategy(), passes), zoom it using the desktop control, then dock it with that strategy as from. The wrapper exposes the desktop float hook, but lacks the desktop marker tested here. Docking clears x and y while leaving the zoomRecord and the maximized placement.size on the tab. It should discard the temporary zoom and restore the original extent, as it does when docking from a bare desktop. Re-floating from a wrapped desktop skips the same zoom cleanup.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/layout/desktop/strategy.ts, src/layout/page/strategy.ts, src/layout/warp/compose.ts
- size: function
- cause: desktop detection stops at strategy wrappers
- confidence: sure

## Floating into an active swell warp misses the requested corner
- where: src/tear/float.ts:206 (evaluateFloatPlacement)
- scenario: Set a mounted Warp host's layout pointer within reach of a pane and float a tab at a visible point in the swell field. The float path obtains the pointer but the place hook never receives it. Warp's swell inverse uses an identity transform when it has no pointer, then layout with the active pointer scales or lifts the pane, shifting the drawn corner away from the requested point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/warp/compose.ts, src/layout/page/strategy.ts, src/tear/wrap.ts
- size: design
- cause: float hook drops the active layout pointer
- confidence: sure

## Wrapping a floater can switch its visible size to a fixed extent its layout ignores
- where: src/tear/wrap.ts:153 (prepareFloatSlot)
- scenario: Float a tab at 300×200 into floating(strip), then set its placement.size to 500×350 with patchPlacement. Floating still draws 300×200 because the explicit tear record wins there. Stack another pane onto it. Slot capture uses itemSize, which takes 500×350 first, then writes a new wrapper tear record at that size. The wrapper jumps to 500×350 even though it is meant to inherit the target's 300×200 floating slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot sizing uses desktop's size precedence for floating
- confidence: sure

## Wrapping an authored desktop icon erases its stored window coordinates
- where: src/tear/wrap.ts:184 (wrapDock)
- scenario: Give a desktop icon placement { icon: true, x: 80, y: 60 } with no float size record and no minimized flag, then wrap it using store.stackNodes or store.splitInto. Desktop's float predicate says the icon is tiled, but holdsFloat treats the coordinates as evidence that it floated and the wrapper move clears them on the child. The drag engine's sourceFloatStrategy explicitly recognizes this same authored-icon case and preserves its coordinates.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: wrapper cleanup treats authored icon coordinates as float metadata
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 6 findings, files read: 7 -->
