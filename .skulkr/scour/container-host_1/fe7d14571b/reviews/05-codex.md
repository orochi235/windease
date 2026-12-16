## A content-sized pane keeps its old width when an image finishes loading
- where: src/container-host/dom.ts:156 (observeNatural)
- scenario: A width-by-content pane contains a fixed-height image whose width follows its intrinsic aspect ratio. The image finishes loading after the first measurement while the measurement wrapper retains its assigned width and height. Neither observer fires, so the pane keeps the old unwrapped width until another change happens. The intrinsic size becoming available should update the pane.
- evidence: read
- severity: medium
- size: function
- cause: content observation misses resource loads that leave the observed box unchanged
- confidence: sure

## An important logical width can override the max-content measurement
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: A DOM binding observes a horizontal writing-mode element whose inline style contains `width: 100px !important; inline-size: 180px !important` in that order. The adapter updates the existing physical declaration in place, so the later logical declaration still sets its width to 180px during the measurement even when the content needs 250px. The report should give the unwrapped width.
- evidence: read
- severity: low
- size: function
- cause: measurement only overrides physical width properties
- confidence: likely

## Viewport observation can publish a size from a frame whose binding was replaced
- where: src/container-host/dom.ts:69 (observe)
- scenario: A host watches viewport and pointer geometry. A resize reprojects the pointer, and the resulting synchronous layout subscriber switches to a fixed viewport and tears down the observation. The original callback then writes its former frame's content rect over that fixed size. An observation that lost ownership during pointer publication should no longer write.
- evidence: read
- severity: low
- size: line
- cause: viewport observer ownership is unchecked after a synchronous notification
- confidence: sure

## Pointer capture keeps feeding off-container coordinates into layout
- where: src/container-host/dom.ts:243 (observePointer)
- scenario: Press a touch pointer on a child of a pointer-enabled container and slide outside. The browser implicitly captures that pointer on the child, so its moves continue to bubble to the observer without a boundary leave while captured. Layout keeps receiving points outside the container even though the pointer input is documented as present only while over it.
- evidence: read
- severity: medium
- size: function
- cause: pointer presence is inferred from event delivery during capture
- confidence: sure

## Updating a reused preview's nested size leaves cached geometry stale
- where: src/container-host/inputs.ts:92 (setPreview)
- scenario: A headless caller reuses a preview for an incoming pane. It lays out the preview with `insertItem.natural.w = 120`, changes that ordinary Size field to 180 while the cursor stays still, and calls `setPreview` again. The stored item holds the same nested Size, so the equality check sees two copies of 180 and the cached preview remains 120px wide. Re-submitting the changed preview should invalidate it.
- evidence: read
- severity: medium
- size: function
- cause: retained preview aliases nested layout inputs
- confidence: sure

## Editing and resubmitting a natural size returned by the host skips invalidation
- where: src/container-host/host.ts:120 (naturalSize)
- scenario: A canvas binding reads a pane's current Size with `naturalSize(id)`, updates its writable `w` after measuring new content, and resubmits it with `setNaturalSize`. The read returned the stored object, so the write sees a zero delta and leaves the pane's cached placement at its previous width. The measured size and layout should agree.
- evidence: read
- severity: low
- size: line
- cause: the measurement accessor exposes the mutable cache entry
- confidence: sure

## Fast preview misses a collapse caused by an unsplit below a direct child
- where: src/container-host/compute.ts:89 (compute)
- scenario: A one-column grid with the built-in collapse policy has a visible child G whose only child is a visible auto-unsplit group H. Drag H's visible pane into the grid and leave its hidden sibling behind. H unsplits into G, leaving G with only a hidden pane. The fast-preview guard sees neither a removed direct child nor a replacement directly in the grid and previews G at its open size. The full projection sees the replacement in G and collapses G's grid row.
- evidence: read
- severity: medium
- size: function
- cause: the fast-path guard misses replacement of a container child's own child
- confidence: sure

## Preview retains a promoted pane's old geometry when its hints change
- where: src/container-host/compute.ts:86 (compute)
- scenario: An insertion preview promotes the surviving pane of a two-pane auto-unsplit group into the destination. After reading the preview, update that survivor's minimum size or turn while the cursor stays still. The preview consumes the survivor's hints but records only its ID for cross-host measurement notifications. The survivor still belongs to the old group, so normal child and source invalidation misses it and the preview keeps its old geometry.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/state.ts
- size: design
- cause: preview dependency tracking omits the promoted node record
- confidence: sure

## An incoming child is filtered using its old membership
- where: src/container-host/compute.ts:76 (compute)
- scenario: A headless binding shares a destination-membership predicate between its host's `includeChild` and its renderer. It previews a visible pane moving in from another container. The host runs the predicate on the pane with its original `membership.parentId`, so it drops the preview entirely. The same predicate includes the pane immediately after the move. The preview should evaluate the membership it is projecting.
- evidence: read
- severity: low
- size: function
- cause: incoming filter runs on the pre-move node
- confidence: sure

## A pointer-enabled container misses a stationary pointer when it enters under it
- where: src/container-host/dom.ts:280 (observePointer)
- scenario: While the mouse is still, scrolling or reflow brings a pointer-enabled container under it. The browser can dispatch a boundary enter without a pointer move. The observer listens for movement and leave but never handles enter, so the strategy still receives no pointer until the mouse moves.
- evidence: read
- severity: low
- size: line
- cause: the first pointer sample requires a move event
- confidence: sure

## A border-box max-content measurement can count its own decoration twice
- where: src/container-host/dom.ts:34 (maxContentWidth)
- scenario: A DOM binding passes the same element as the measured content and the chrome so a decorated element is measured as one pane. It uses `box-sizing: border-box` and has 100px of unwrapped content plus 20px of horizontal padding. With `width: 'max-content'`, the computed width already includes the padding, and `reportNatural` adds it again. The host reports 140px where the pane needs 120px, while the ordinary box measurement reports 120px.
- evidence: read
- severity: low
- size: function
- cause: max-content width and observer width use different box models
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 11 findings, files read: 5 -->
