## A sized float discards the strategy's fixed-size placement
- where: src/tear/float.ts:262 (evaluateFloatPlacement)
- scenario: A custom desktop-style float hook lists size in its keys and returns a fixed extent of 160×120 after snapping an explicitly requested 150×110 tear to its grid. The operation writes the requested preferred extent and deletes the hook's fixed extent. The float contract says the returned fixed size is applied and recorded so docking can restore the pane's previous fixed extent.
- evidence: read
- severity: medium
- fix: src/layout/float-size-record.ts, src/tear.test.ts
- size: function
- cause: explicit-size handling clears the merged size and skips strategy-size ownership tracking
- confidence: sure

## A float loses a source measurement when the pane leaves a surviving parent
- where: src/tear/hosts.ts:136 (holdMeasured)
- scenario: Tear one of two size-to-content tabs with a natural-size reader that looks up the requested child among the source's children. The reader returns the departing tab's measurement before the move. After the move, while the other tab keeps the source alive, the float hook receives an incoming item without that measurement. A sized deformation calculation then falls back to another extent or no extent.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: held measurements are used only when the former parent disappears
- confidence: sure

## A transfer computes the drop corner using a fixed size it then removes
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Float a pane with a preferred extent of 120×80 into a custom parent whose hook owns a fixed size of 240×160. Transfer it without an explicit size to a tilted desktop, passing the previous strategy as from. The desktop's warp inverts the requested corner using the incoming fixed extent. Source cleanup then deletes that extent, so the desktop draws the 120×80 pane at a different corner.
- evidence: read
- severity: medium
- fix: src/layout/float-size-record.ts
- size: function
- cause: the position hook sees source-owned sizing before it is projected away
- confidence: sure

## A replacement can apply the destination's pointer warp twice
- where: src/tear/wrap.ts:122 (placeFloatSlot)
- scenario: In a desktop using Warp with swell and a live layout pointer, stack an earlier window onto a later cascaded window. Removing the earlier window changes the replacement's implicit cascade slot, so the wrapper persists the old drawn corner. The old corner is already swelled, but the float hook receives no pointer and leaves it in drawn coordinates. The subsequent layout swells that corner again.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: slot position lookup carries the layout pointer but slot placement drops it
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 4 findings, files read: 7 -->
