## A tear can write the old strategy's state into its replacement
- where: src/tear/float.ts:117 (floatNode)
- scenario: Float a tab into a desktop ancestor while the source host's synchronous strategy depart hook calls setStrategy on that ancestor. The move runs depart before PLACE_ARRIVAL. The arrival callback still invokes the former desktop float hook and writes its placement, or writes an incompatible state if the former strategy was floatingStrategy. The captured installation check only protects the bookkeeping after moveNode. The tear should fail atomically once the strategy it was planned for is gone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: installation check runs after the float hook and its writes
- confidence: sure

## An unsized transfer into Warp uses the zoomed size to position an unzoomed pane
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Zoom a window on a plain desktop, then call floatNode to transfer it into a desktop wrapped with tilt, passing the source strategy in from, an at point, and no size. Warp inverts the requested corner using the incoming window's zoom-sized placement. The cleanup later restores the pre-zoom size, so Warp draws a different corner from the one requested. Positioning should use the size the window will have after unzooming.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: float hook sees the item before desktop zoom cleanup
- confidence: sure

## Wrapping a floating pane can change the width of its slot
- where: src/tear/wrap.ts:27 (wrapSize)
- scenario: A pane has fixed placement size 120 by 80 and a preferred size of 240 by 160, then is floated without an explicit tear size into floatingStrategy. That strategy draws it at 240 by 160. Stack another pane onto it. wrapSize chooses the fixed 120 by 80 through itemSize despite the floating strategy drawing a larger slot, and captureSlot installs that smaller size as the wrapper's preferred size. The wrapper should retain the floating slot's extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic item size takes precedence over the floating strategy's own size
- confidence: sure

## Pruning a source can discard a caller-supplied incoming measurement
- where: src/tear/hosts.ts:114 (holdMeasured)
- scenario: A headless host supplies naturalSizeOf by looking up the source container's measurement data through store.truth. Float its sole child out of an auto-pruning stack. The callback is first queried for placement after the stack is removed, so it cannot find the data, and holdMeasured has no fallback unless an earlier headless layout noted the size. A float hook that uses the incoming extent, such as Warp's inverse placement, should receive the measurement from before the prune.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: caller measurements are read lazily across source teardown
- confidence: sure

## Docking out of a wrapped desktop leaves the zoom size on the tab
- where: src/tear/metadata.ts:37 (dockPlacementFor)
- scenario: Put desktopStrategy behind pageStrategy or Warp, zoom a floating pane with the desktop controls, then dock the pane into a stack with the wrapped strategy supplied as from. The float keys clear x and y, but hasDesktopLayout only recognizes the unwrapped desktop marker. The tab keeps the zoomRecord and the desktop-sized placement.size, which can also prevent restoring its former fixed size. Direct desktop docking restores the old size and removes the zoom record. Refloating has the same wrapper check.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/layout/desktop/strategy.ts
- size: function
- cause: desktop zoom ownership is checked only on the outer strategy object
- confidence: sure

## Docking from a flowed pager clears a page assignment it never wrote
- where: src/tear/metadata.ts:40 (dockPlacementFor)
- scenario: A tab already has placement.page set, and is floated from a stack into pageStrategy(floatingStrategy(...)) with mode 'flowed'. Its float hook writes the floating marker and leaves page alone. Dock it back using the flowed pager as from. Cleanup deletes page because the hook's static keys include it for assigned mode. A flowed pager should leave the preexisting page value available for a later move to an assigned pager. A float transfer has the same cleanup problem.
- evidence: read
- severity: low
- fix: src/tear/float.ts, src/layout/page/strategy.ts
- size: design
- cause: mode-dependent placement ownership is represented by unconditional keys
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
