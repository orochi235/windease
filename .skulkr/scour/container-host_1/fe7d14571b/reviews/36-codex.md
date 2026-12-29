## Removing a natural-size binding leaves its shell dimensions on the element
- where: src/container-host/dom.ts:198 (observeNatural)
- scenario: Observe an inner measurement element with a padded shell, then tear down the observer and reuse the inner element without shell measurement. Its inline `--windease-chrome-width` and `--windease-chrome-height` still contain the old shell's dimensions, so CSS sizing based on those variables continues to subtract space for a shell that is no longer measured. Destroying the host also leaves the properties behind.
- evidence: read
- severity: medium
- size: function
- cause: measurement teardown disconnects observers without restoring inline properties
- confidence: sure

## Preview metadata can retain IDs of wrappers with no rendered element
- where: src/container-host/outcome-preview.ts:429 (previewLayout)
- scenario: A drop trial inserts a wrapper in a stack or grid that supplies channels for the wrapper, but the wrapper is unplaced and has no flattened pane receiving those channels. If no other child supplies channels, the projected channel map is empty and the spread of the original layout preserves the original channel map keyed by the synthetic wrapper. A host inspecting channels sees an ID for which it has no element. The same fallback is possible for a sticky map whose only entries have no drawable ID.
- evidence: read
- severity: low
- size: line
- cause: empty projected maps leave original maps in the result
- confidence: sure

## Page scrolling leaves the host's visible rectangle at the old offset
- where: src/container-host/dom.ts:375 (observeScroll)
- scenario: Bind `observeScroll(document.scrollingElement)` and scroll the page with the keyboard before any pointer enters the layout. Page scroll dispatches on the document, while the adapter listens for scroll on the scrolling element and only listens for resize on the window. With no resize, the host keeps the old scroll offset and `layout().visible` and sticky geometry lag behind the page.
- evidence: read
- severity: medium
- size: function
- cause: page scroll listener is registered on the element instead of the document
- confidence: sure

## Padding changes can leave the observed scroll clip stale
- where: src/container-host/dom.ts:384 (observeScroll)
- scenario: Observe an overflow wrapper with a fixed CSS content width, then toggle a class that adds horizontal padding. Its client width increases while the observed content box and scroll offset stay fixed. With no scroll or resize callback, `layout().visible.w` still reports the old clip and trailing sticky panes use the old edge.
- evidence: read
- severity: medium
- size: function
- cause: clip is measured from the client box but only the content box is observed
- confidence: sure

## Intrinsic width ignores text changes in content assigned to a slot
- where: src/container-host/dom.ts:307 (watchIntrinsicWidth)
- scenario: Bind max-content measurement to a fixed-width inner element in an open shadow root that contains a slot. Change the light-DOM text assigned to the slot from a short label to a longer one, with both labels fitting on one line. The measurement element's content box keeps its size, and the text node is outside the observed subtree. The ancestry watcher also does not watch character data. The last max-content width remains in layout until another refresh happens.
- evidence: read
- severity: medium
- size: function
- cause: intrinsic measurement watches physical descendants without following slot assignments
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
