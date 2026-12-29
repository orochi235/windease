## Max-content measurements stop following ancestor changes after a two-step reparent
- where: src/container-host/ancestry.ts:42 (createAncestryWatch.refresh)
- scenario: Keep an observed content box mounted in a reusable DOM subtree, remove that subtree, and insert it under a different parent in a later task. The removal callback drops the old ancestors, and insertion into the unwatched new parent does not mutate any watched node. Changing the new parent's font class can then change the unwrapped width of text in a fixed-width, fixed-height box without a resize or a content mutation, leaving the host's natural width stale.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: design
- cause: observation of insertion depends on the new parent already being watched
- confidence: likely

## Drag changes can leave a nested container's collapse-derived size cached
- where: src/container-host/inputs.ts:147 (collapseKey)
- scenario: A horizontal strip hosts a nested horizontal strip with a regular pane and an empty tool container. The collapse policy changes the empty tool container's extent from 20 px to 80 px when a drag starts. The regular pane's positive minimum makes the inner strip report a floor that includes the tool container's extent. The outer host keeps allocating the old width because its key includes only the nested strip's own collapse and resize lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse invalidation ignores the derived size hints consumed by layout
- confidence: sure

## A flattened split loses channels declared for unplaced outer panes
- where: src/container-host/outcome-preview.ts:354 (previewLayout)
- scenario: A strategy supplies rectangle channels for an unplaced pane as well as placements for a new split. The outer channel values survive through the keyed fallback, but the rectangle declarations are accumulated only from placed panes with channels. When the split's inner strategy provides a rectangle declaration and no placed outer pane has channels, that inner declaration list replaces the outer list, leaving the unplaced pane's surviving values without their declared geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle schema is gathered from a subset of the channel values
- confidence: sure

## A preview seam can resize a different neighbor from the one it draws beside
- where: src/container-host/outcome-preview.ts:386 (previewLayout)
- scenario: A strip with neighbor resizing draws A next to B. Preview an incoming C between them and use the keyboard on the displayed seam after A. The preview retains the seam ID based on A, with C as its neighbor. Dispatch looks up that ID in the live row A, B and can write B's size even though the displayed seam is between A and C.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/strategy-calls.ts
- size: function
- cause: trial affordance IDs are exposed without matching their live participants
- confidence: sure

## A newly split wrapper previews nested panes without the supplied registry's limits
- where: src/container-host/outcome-preview.ts:59 (layoutOutcome)
- scenario: In a headless host, preview splitting beside a pane that is itself a container. Its custom strategy is registered in the host's registry only and reports a positive minimum width from its children. The prospective split wrapper has no attached host yet. Although layoutOutcome uses the supplied registry to choose the wrapper's strategy, its item adapter gets the registry from the wrapper's attached host, so it drops the nested pane's custom minimum. The preview can draw it narrower than the committed layout once the new wrapper gets its host with that same registry.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: supplied registry reaches strategy selection but not item limit derivation
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts
<!-- done: 5 findings, files read: 7 -->
