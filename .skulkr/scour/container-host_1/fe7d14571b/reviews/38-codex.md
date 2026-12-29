## Page scrolling does not update the observed scroll offset
- where: src/container-host/dom.ts:387 (observeScroll)
- scenario: Bind observeScroll to document.scrollingElement, which this function explicitly supports, and scroll the page after the initial resize measurement. The viewport scroll event is dispatched on the document, while the adapter subscribes to scroll on the element and resize on the window. With no pointer observer or resize to trigger another sample, visible keeps its old offset and scroll-dependent rendering stays stale.
- evidence: read
- severity: medium
- size: line
- cause: scroll listener attached to the element for a document scroll source
- confidence: sure

## Natural measurement teardown leaves its shell dimensions on a reused element
- where: src/container-host/dom.ts:142 (writeChrome)
- scenario: Observe an inner measurement box with a padded shell, tear the binding down, then reuse the same box without a shell. The old inline --windease-chrome-width and --windease-chrome-height remain, so any sizing rule using those properties still subtracts the old padding. The teardown should release the style overrides it installed.
- evidence: read
- severity: low
- size: function
- cause: inline style mutations have no paired cleanup
- confidence: sure

## Split preview can paint a flattened pane over a later tied sibling
- where: src/container-host/outcome-preview.ts:483 (reservePreviewDepths)
- scenario: Give a split wrapper and its next overlapping sibling the same outer depth, with two distinct inner depths as in src/container-host.split-preview.test.ts. The wrapper's top pane and the later sibling get the same final depth (14 in that test). If the arriving pane is painted after the incumbent siblings, it can now cover the later sibling at their overlap. After commit the wrapper's entire stacking context is below that sibling, regardless of the pane's inner depth.
- evidence: read
- severity: medium
- size: function
- cause: the reserved range ends at the last occupied depth instead of after it
- confidence: sure

## Max-content measurements miss edits to text assigned to a measured slot
- where: src/container-host/dom.ts:320 (watchIntrinsicWidth)
- scenario: Observe a fixed-width measurement box inside an open shadow root that contains a slot. Change the text inside an already assigned light-DOM element from a short label to a longer one while the box's width and height stay the same. No slot assignment changes. The content observer sees only the shadow subtree and the ancestry observer watches the host itself without its subtree, so the reported unwrapped width stays at the short label's width until an unrelated refresh.
- evidence: read
- severity: medium
- size: function
- cause: content mutation observation follows DOM descendants without assigned nodes
- confidence: sure

## Split preview can omit the incumbent and still show a successful split
- where: src/container-host/outcome-preview.ts:339 (previewLayout)
- scenario: Register a custom row strategy for the split wrapper that places the arriving pane but omits the incumbent from placements at a small viewport, without filling the optional unplaced field. The flattened preview draws the source and silently drops the incumbent. A new split that cannot draw every pane should fall back to the undisplaced layout.
- evidence: read
- severity: medium
- size: function
- cause: missing placements are detected only through the optional unplaced list
- confidence: sure

## Hand preview reuses a reorder trial across lock suspension
- where: src/container-host/compute.ts:125 (runHostPreview)
- scenario: Set a hand preview that reorders two siblings in a container with lock.arrange, then read layout() to cache the refused trial. Read again inside store.withLocksSuspended. currentLayout runs again, but sourceFree and targetOpen do not check arrange for a plain insertion, and the same DropTrials cache returns the earlier refusal. The now-permitted reorder still has no preview. Reading in the opposite order can reuse a successful trial after the lock returns.
- evidence: read
- severity: low
- fix: src/dnd/hand-preview.ts or src/dnd/DragEngine/accept/outcomes.ts if keyed at trial creation
- size: line
- cause: the hand trial cache survives a change in lock enforcement
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 7 -->
