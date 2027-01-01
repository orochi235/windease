## A rolled-back replacement leaves its natural size on the original pane
- where: src/container-host/host.ts:127 (setNaturalSize)
- scenario: A headless binding measures a content-sized pane at 60px, then in a store transaction unregisters it, registers a replacement under the same ID, and reports 120px before a later operation throws. The original pane comes back, but its host still reports 120px and lays it out with the replacement's measurement. The lifecycle owner recorded on the measurement only affects committed removal cleanup. Rollback should leave the restored pane with its own 60px measurement.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: replacement measurement overwrites the previous lifecycle's entry before commit
- confidence: sure

## A scroll frame's visible extent can stay stale when padding replaces border
- where: src/container-host/dom.ts:406 (observeScroll)
- scenario: An overflow wrapper has a 200px content width and 10px left and right borders. A class change replaces those borders with 10px left and right padding, keeping the content and border boxes the same size and leaving the scroll offset at zero. The client width grows by 20px, but neither resize observer nor the scroll listener samples it. The cached visible width should grow with the client box so trailing sticky panes and clipping use the new edge.
- evidence: read
- severity: low
- size: function
- cause: client box changes are inferred from content and border resize events
- confidence: sure

## A split preview localizes the pointer against the sticky slot's resting position
- where: src/container-host/outcome-preview.ts:430 (previewLayout)
- scenario: In a horizontal scrolling strip, split a sticky pane that is drawn at layout x=200 because of scroll while its resting rectangle starts at x=0. The wrapper inherits the slot's sticky placement. With the pointer at x=220 in the parent's scrolled layout coordinates, a pointer-reading wrapper should see x=20. Its input instead uses x=220 relative to the resting slot and can omit the pointer altogether if the wrapper is narrower than 220px. The preview cursor has the same error.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: wrapper-space input conversion uses the unscrolled rectangle
- confidence: sure

## A flattened stack's inactive tab is missing from the preview's unplaced list
- where: src/container-host/outcome-preview.ts:532 (previewLayout)
- scenario: Drop a pane onto another to preview a new stack in a strip. The stack places the incoming pane and reports the incumbent tab as unplaced. Flattening keeps both tabs' channel values and the active pane's rectangle, but the preview's unplaced list only comes from the outer strip. A consumer that uses this list for its overflow or withheld-tab UI never sees the incumbent there.
- evidence: read
- severity: medium
- size: function
- cause: only outer unplaced IDs are projected
- confidence: sure

## The first pane of a flattened wrapper can paint below a preceding tied slot
- where: src/container-host/outcome-preview.ts:615 (reservePreviewDepths)
- scenario: An overlapping layout places three siblings in order source, ordinary pane, incumbent, all at z=0. Preview splitting the source into the incumbent's slot. The trial puts the ordinary pane before the new wrapper, so that pane should paint below the entire wrapper. Depth reservation gives the ordinary pane and the first child of the wrapper the same z. When that first child is the source, its mounted element still precedes the ordinary pane and can paint below it.
- evidence: read
- severity: low
- size: function
- cause: equal depths are separated after a wrapper but not when entering one
- confidence: sure

## A first headless preview compares handles against the wrong live state
- where: src/container-host/outcome-preview.ts:653 (readLiveHandles)
- scenario: A headless renderer calls runStrategyForContainer with a preview on its first draw and supplies the current strategy state explicitly. Its strategy uses that state to choose which panes a stable handle ID controls. The ordinary draw uses the supplied state, but the preview's handle comparison uses persisted or initial state because there is no previous headless draw to consult. A handle valid in both the actual resting draw and the drop result can be suppressed solely because its initial-state target differs.
- evidence: read
- severity: low
- size: function
- cause: handle comparison ignores the explicitly supplied headless state
- confidence: sure

## An adopted measurement box keeps watching the old document's fonts
- where: src/container-host/dom.ts:277 (watchIntrinsicWidth)
- scenario: A DOM host moves a content-sized pane's existing measurement element into a same-origin iframe. The ancestry observer follows the element into the new document. If that document then finishes loading the pane's web font, the text's unwrapped width can change while the measured element's constrained width and height stay fixed. The binding listens to loadingdone only on the original document, so the layout retains the fallback-font width until another event triggers measurement.
- evidence: read
- severity: low
- size: function
- cause: font and window subscriptions are bound only at creation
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
