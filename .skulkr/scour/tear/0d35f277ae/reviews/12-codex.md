## Docking or refloating a zoomed window through a layout wrapper leaves its desktop zoom behind
- where: src/tear/metadata.ts:37 (dockPlacementFor), src/tear/float.ts:224 (evaluateFloatPlacement)
- scenario: Put a desktop under pageStrategy or Warp, zoom a window using its desktop control, then dock it into a stack. The dock removes the desktop coordinates but leaves zoomRecord and the fixed size written by zoom. The old user size should be restored and the desktop zoom record cleared, as happens when docking from a bare desktop. An unsized refloat through the same wrapper likewise retains the zoom size, even though it writes new coordinates.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/layout/desktop/strategy.ts
- size: function
- cause: desktop detection sees only the outer strategy object
- confidence: sure

## A float hook can erase a fixed size it never wrote
- where: src/tear/metadata.ts:18 (floatWrittenKeys)
- scenario: A custom hybrid layout declares size among its float keys because some windows get a fixed extent, and returns only its floating flag and coordinates for windows that already have a fixed extent. Float an existing pane with placement.size set to { w: 240, h: 160 } without passing input.size, then dock it. No size record was written and the dock clears the pane's original fixed size. An explicit same-parent float of a tiled pane in this layout has the related problem that it omits the original fixed size from the restoration record.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/layout/float-size-record.ts
- size: design
- cause: advertised keys are treated as ownership of existing values
- confidence: sure

## Mounting a host before its first measurement hides usable headless measurements during a tear
- where: src/tear/hosts.ts:95 (measuredSize)
- scenario: Lay out a content-sized tab headlessly with a natural size of 240 × 160, then attach a ContainerHost for its stack and float the tab before the host registers its first measurement. With no explicit tear size, the float hook sees no incoming natural size. The host's empty map misses and notedNaturalSizes suppresses the headless reading merely because a host is attached. The same float just before attachment receives the measurement.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless measurements are suppressed on attachment before a replacement measurement exists
- confidence: sure

## Release state can be seeded from a different view than the source strategy
- where: src/tear/hosts.ts:32 (containerStateFor)
- scenario: Mount two hosts on the same floating source, one measured and one attached later but still unmeasured, and use a float strategy whose initialState records the measured widths of its resident panes and whose release removes the departing pane. With no persisted state, dock a floating pane using that strategy. The seed uses the newest host through layoutContextOf, losing the resident measurements that the measured view uses, and release persists that incorrect seed. The matching measured host is preferred when the same container is used as a float destination.
- evidence: read
- severity: low
- fix: src/tear/departure.ts
- size: function
- cause: release seeding bypasses measured host selection
- confidence: sure

## Stacking onto a zoomed desktop window makes the wrapper stay large after unzooming
- where: src/tear/wrap.ts:153 (prepareFloatSlot)
- scenario: On a bare desktop, start with a window whose only size is a 240 × 160 preferredSize. Zoom it to fill an 800 × 600 viewport and stack a second pane onto it. The new wrapper inherits the zoom record and the 800 × 600 fixed size, but also gets 800 × 600 as its preferred size from wrapSize. Pressing the wrapper's zoom control restores the old position and removes the fixed size. The wrapper still draws at 800 × 600 because its preferred size now holds the zoom extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary zoom size becomes the wrapper's unzoomed sizing hint
- confidence: sure

## An unsized float of a zoomed window into a tilted desktop uses the wrong extent to find its drop point
- where: src/tear/float.ts:205 (evaluateFloatPlacement)
- scenario: Zoom a window with a 100 × 100 preferred size in a bare desktop. Use floatNode with that desktop as from, no size override, and a destination using warp(desktopStrategy(), [tilt({ tilt: 1 })]) with clamp disabled. The destination hook inverts the requested corner using the zoomed placement size on incoming. Float cleanup then removes that size, so the destination draws a 100 × 100 window whose tilted corner misses the requested point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry is calculated before outgoing size metadata is cleared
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
