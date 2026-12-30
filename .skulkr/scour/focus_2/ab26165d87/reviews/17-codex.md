## A long-lived pane accumulates measurement entries for retired parents
- where: src/focus/strategy-visibility.ts:411 (noteHeadlessStrategy)
- scenario: Move one content-sized pane through a series of temporary containers in a headless workspace, draw it in each container with its measured size, and destroy each container once it is empty → the live pane's lifecycle keeps a map entry for every parent ID it has visited, even after the old measurement maps are collected. Retiring a parent should release its entry so the map tracks live sources.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: design
- cause: WeakRef releases the measurement map but does not remove the parent ID
- confidence: sure

## A rolled-back operation can erase the last headless measurements
- where: src/focus/strategy-visibility.ts:651 (dropNotedNaturalSizes)
- scenario: Draw a strip headlessly with measured content sizes, attach a ContainerHost, and call its setNaturalSize inside a store transaction that then throws. Destroy the temporary host and ask the store to choose a focus successor → the stored headless note has lost its natural sizes, so visibility can be predicted from fallback sizes instead of the last headless drawing. Restoring the store operation should also restore the measurements cleared from its focus projection.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: unjournaled mutation of the headless layout note
- confidence: sure

## A newly shown ancestor can leave its descendants blocked by stale geometry
- where: src/focus/revealed.ts:138 (undrawnGeometry)
- scenario: A hidden container G holds a locally visible child container P. The last frame's geometry reports P unplaced while G is hidden. Show G and move the focused pane into P before the next frame, with measured strip layouts that now place both containers → the move announcement is suppressed. The old and new local layouts of G both report P open, so P's old geometry is treated as current even though the old ancestor path could never draw P.
- evidence: read
- severity: medium
- fix: src/focus/revealed.ts
- size: function
- cause: compares sibling layout without checking whether the old ancestor path was visible
- confidence: sure

## Arrow navigation can take its viewport from a host that has never drawn
- where: src/focus/strategy-visibility.ts:101 (navigationHost)
- scenario: Attach two ContainerHosts for the same parent with the same registry. Give the first a viewport and leave the second unmeasured, then call resolveNavigation with that registry and geometry from the first host, with sourceHost omitted. A strategy whose navigate hook returns null when container is absent vetoes the arrow move because the resolver picked the second host. The measured host with the same registry supplies the viewport and can resolve the move.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: registry matching discards the measured-host preference
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
