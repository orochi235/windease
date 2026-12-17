## A rotating container can report that the pointer is still inside after it leaves the drawn box
- where: src/container-host/dom.ts:258 (observePointer)
- scenario: A pointer-sensitive nested container rotates under a stationary pointer near its edge. The screen bounding rectangle can still contain the pointer after the actual box has rotated away. The frame callback passes an out-of-box layout point to the strategy instead of clearing the pointer.
- evidence: read
- severity: medium
- size: function
- cause: axis-aligned containment test before inverse transformation
- confidence: sure

## A natural-size callback can give a newly bound child the previous child's measurement
- where: src/container-host/dom.ts:139 (observeNatural)
- scenario: A ResizeObserver delivery contains entries for two measured elements. Reporting the first invalidates a headless host and synchronously calls a subscriber, which reuses the second element for a new child. When the observer processes the second entry it looks up the new owner and publishes the old entry's content rectangle for that child, which can mis-size the next layout until a fresh observation.
- evidence: read
- severity: medium
- size: function
- cause: observer batch entries resolved against mutable ownership
- confidence: sure

## Content-width measurements can miss inherited typography changes
- where: src/container-host/dom.ts:191 (observeNatural)
- scenario: A capped content-width pane displays a one-line label with fixed line height. Changing a theme class above the measured element increases its inherited font size while the capped box keeps the same width and height. No mutation inside the measured subtree, font loading event, or content-box resize occurs, so the host keeps the old unwrapped width even though the label now takes more space.
- evidence: read
- severity: medium
- size: design
- cause: intrinsic-width invalidation observes only local mutations and box dimensions
- confidence: sure

## Fast grid previews use collapse answers from the current order
- where: src/container-host/compute.ts:135 (compute)
- scenario: A grid contains an empty group whose collapse policy reads the parent's child order through the documented getNode callback and collapses the group when it is first. Reordering a pane ahead of the group changes that answer in the full projection and after commit. The fast hook receives ordinary items, so the group still holds a collapsed track in the preview.
- evidence: read
- severity: medium
- size: function
- cause: fast path runs with unprojected collapse inputs
- confidence: sure

## Drop previews filter the source using placement that the drop changes
- where: src/container-host/compute.ts:80 (compute)
- scenario: A host draws only unpinned children. Drag a pinned pane from another parent into this host's container, which has allowsPinning disabled. The preview filter sees the source's old pinned placement and excludes it, although the committed move clears the pin and the pane is rendered. A same-parent cell drop likewise tests the old cell for a filter that draws only children without a cell, although commit writes the new cell.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: function
- cause: filter projection omits landed placement changes
- confidence: sure

## Updating a nested split option in place leaves the previous preview cached
- where: src/container-host/inputs.ts:97 (setPreview)
- scenario: A host registers a custom strip strategy whose split config has a nested sizing object. It displays a split preview, updates the sizing object, and submits the request again at the same cursor position. The saved config shares the nested object, so equality succeeds and the preview retains the previous dimensions.
- evidence: read
- severity: low
- size: line
- cause: shallow copy of nested preview config
- confidence: sure

## Editing a view returned by the host can bypass layout notifications
- where: src/container-host/host.ts:183 (ContainerHost.view)
- scenario: A headless binding reads the current view into a variable, adds 10 to its x coordinate, and passes it to setView to pan. The initial call throws when it tries to modify the frozen identity object. After a view has been set, the same sequence mutates the live cached view and setView sees equal values, so subscribers are never notified.
- evidence: read
- severity: medium
- size: line
- cause: getter exposes internal view storage as mutable
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 7 findings, files read: 5 -->
