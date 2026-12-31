## An intrinsic-width observer stops following ancestry after a detached refresh
- where: src/container-host/ancestry.ts:41 (createAncestryWatch)
- scenario: A binding temporarily removes its measurement element and lets mutation observers run before inserting it under an ancestor with a different font. If both steps happen before ResizeObserver samples and the constrained box keeps its dimensions, the removal refresh leaves no ancestor observations and the insertion never triggers another refresh. The reported max-content width can stay at the detached or original width, and subsequent class changes on the new ancestor are missed.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: function
- cause: a detached element has no observed insertion point
- confidence: likely

## A cached drag preview can outlive the external inputs its drop trial used
- where: src/container-host/compute.ts:96 (currentLayout)
- scenario: Two hosts draw one drop target, and its landing hook uses the viewport of the host chosen to run it, as in the measured landing-hook tests. Show the drag preview on the other host, then resize the hook's host from 350px to 450px without moving the pointer. The preview host's own inputs and the store version have not changed. Its clean cache bypasses the supplied outcome's refresh, so it keeps drawing the drop with the old landing width even on an explicit layout() read.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/container-host/wire.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: cached layout only validates hand-set trial dependencies
- confidence: likely

## The scroll adapter can miss a change to the client area when both observed boxes stay the same
- where: src/container-host/dom.ts:406 (observeScroll)
- scenario: A scroll wrapper uses border-box sizing and switches from a 4px border and 4px padding to no border and 8px padding on each side. The content and border box dimensions stay the same, but clientWidth and clientHeight increase by 8px. Without a scroll event the adapter never resamples, so visible layout geometry and sticky positions continue using the old clip.
- evidence: read
- severity: low
- size: function
- cause: the observed box dimensions do not determine the client area
- confidence: sure

## Flattened preview channels keep the trial IDs in their owner maps
- where: src/container-host/outcome-preview.ts:359 (previewLayout)
- scenario: A drop dissolves a group, and its surviving pane is an active tab with other tabs in the outer stack. The preview draws that active body using the old group's ID, and it remaps the tab-band channel values to rendered IDs. The tab-band declaration still names the survivor's trial ID as the owner of withheld tabs, so a consumer resolving the owner against preview placements cannot find the enclosing pane.
- evidence: read
- severity: low
- size: function
- cause: projection remaps channel entries without remapping owner references
- confidence: sure

## Flattening a new wrapper drops the list of panes that it withheld
- where: src/container-host/outcome-preview.ts:532 (previewLayout)
- scenario: Preview stacking a dragged pane onto a resident so the new stack places the arriving tab's body and withholds the resident's body. The host projects the resident's tab channels, but its unplaced list contains only entries from the outer layout. A headless consumer using ContainerLayout.unplaced to populate its withheld-pane UI never sees the resident during the preview.
- evidence: read
- severity: low
- size: function
- cause: unplaced results are collected only from the outer layout
- confidence: sure

## Inline text has no usable natural measurement through the DOM adapter
- where: src/container-host/dom.ts:175 (observeNatural)
- scenario: A DOM binding passes a plain text span inside a pane to observeNatural, following the documented requirement to observe an inner element. ResizeObserver does not deliver content-box measurements for ordinary non-replaced inline elements. The adapter reports no size, including with width set to max-content, because the intrinsic-width watcher waits for the first resize sample before it can report anything.
- evidence: read
- severity: low
- fix: src/container-host/host.ts
- size: design
- cause: the Element API accepts targets without a ResizeObserver sizing box
- confidence: sure

## An overlapping preview wrapper can tie the preceding pane's stacking depth
- where: src/container-host/outcome-preview.ts:608 (reservePreviewDepths)
- scenario: A strategy places two overlapping slots at z=0 in child order. The second slot is a split wrapper in the trial. Depth reservation gives the first ordinary pane and the first flattened pane of the wrapper the same z. If a binding keeps mounted element order and the flattened pane precedes the ordinary pane in that order, the ordinary pane covers it, although the committed wrapper would paint over the ordinary pane.
- evidence: read
- severity: low
- size: function
- cause: tied depth advances after wrappers only
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 7 findings, files read: 7 -->
