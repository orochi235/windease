## An image load can leave the measured max-content width stale
- where: src/container-host/dom.ts:158 (observeNatural)
- scenario: A horizontally content-sized pane contains an image that finishes loading after the first measurement. If the inner box keeps its assigned width and the image has a fixed CSS height with auto width, loading supplies the image's intrinsic aspect ratio and changes its unwrapped width without resizing the inner box or mutating its DOM. Neither observer remeasures, so the pane keeps its old width until an unrelated change.
- evidence: read
- severity: medium
- size: function
- cause: intrinsic width changes can bypass both box resize and DOM mutation
- confidence: likely

## A stationary pointer goes stale during transforms that preserve the bounding box
- where: src/container-host/dom.ts:217 (observePointer)
- scenario: Hover a square layout box at an off-center point while an ancestor's CSS animation switches from identity to a horizontal reflection. The box can retain all four bounding rectangle values while the layout-space x coordinate flips. The animation samples produce no class or style mutation, so the pointer-sensitive strategy continues receiving the prior coordinate.
- evidence: read
- severity: low
- size: function
- cause: position tracking compares only the axis-aligned bounds
- confidence: sure

## Rebinding natural measurement from a layout subscriber can leave an orphan observer
- where: src/container-host/dom.ts:130 (observeNatural)
- scenario: Measure a pane on element A and read the resulting layout. Rebind the pane to B while a layout subscriber responds to the cleared measurement by binding the same pane to C. Forgetting A calls the subscriber synchronously, so C installs its observer and release before the outer call resumes and overwrites that release with B's. C still reports sizes under the same key, and its returned teardown cannot unobserve it.
- evidence: read
- severity: low
- size: function
- cause: replacing the keyed release across a synchronous notification
- confidence: sure

## Editing a reused preview item can leave the cached preview at its previous size
- where: src/container-host/inputs.ts:76 (setPreview)
- scenario: A host reuses an incoming item's mutable hints between drag samples. After drawing the ghost at a preferred width of 160, it changes that width to 240 and calls setPreview at the same cursor, as can happen when the dragged pane updates in place. The shallow copy retained the same nested hints object, so the equality check sees 240 on both sides and leaves the old geometry cached.
- evidence: read
- severity: medium
- size: function
- cause: preview snapshot aliases mutable nested input
- confidence: sure

## Mutating a reported natural size bypasses layout invalidation
- where: src/container-host/host.ts:120 (ContainerHost.naturalSize)
- scenario: A headless binding obtains a pane's reported Size and edits its width before passing it back to setNaturalSize. The getter returns the mutable map entry, so the edit changes the stored measurement immediately and setNaturalSize then sees zero difference. The cached placement remains sized from the old width.
- evidence: read
- severity: low
- size: line
- cause: public read exposes the measurement cache entry
- confidence: sure

## A cell preview can change acceptance when given an irrelevant child order
- where: src/container-host/compute.ts:136 (compute)
- scenario: A grid has three visible children and its maxItems is reduced to two. Preview moving one existing child to a different cell. With just cell, the fast hook rejects because the grid remains over capacity. Supply the existing child order as insertOrder and the host routes through layout instead, which accepts the same cell move because it is a reorder. The full order has no effect on the placement order for a cell drop, so the two requests should agree.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: fast and full grid previews apply different capacity checks to local cell moves
- confidence: sure

## A drag update can leave a promoted pane at the previous collapse extent in a preview
- where: src/container-host/inputs.ts:116 (collapseKey)
- scenario: Preview moving one child of a two-pane auto-unsplit group into its grandparent. The other child is an empty container and the preview lays it out in the group's slot. Change the drag input while retaining the preview, using a policy that gives that empty container a different extent for the new drag. The key only checks the grandparent's current children and the incoming child. It never checks the promoted pane, so setDrag leaves the previous extent cached.
- evidence: read
- severity: low
- size: design
- cause: collapse invalidation keys the current tree while the preview lays out the projected tree
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 7 findings, files read: 5 -->
