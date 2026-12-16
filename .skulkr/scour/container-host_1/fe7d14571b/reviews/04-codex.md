## Max-content width can stay stale after a web font loads
- where: src/container-host/dom.ts:155 (observeNatural)
- scenario: Observe a capped, content-width label with a fixed line-height and a web font. The first measurement uses the fallback font. When the web font loads, the text's unwrapped width changes, but its capped box still has the same width and one line of the same height. Font loading does not mutate the subtree, so neither observer reruns the measurement and the pane keeps the fallback font's natural width.
- evidence: read
- severity: medium
- size: function
- cause: intrinsic width invalidation depends on box resize or subtree mutation
- confidence: sure

## Max-content width and height use different box models
- where: src/container-host/dom.ts:33 (maxContentWidth)
- scenario: A headless DOM binding passes the same padded, border-box inner element as both the measurement element and chrome to count its decorations once. When max-content is enabled, computed width already includes padding and borders, and reportNatural adds them again. Height still starts with the observer's content-box extent and counts them once.
- evidence: read
- severity: low
- size: function
- cause: computed width used as content-box width
- confidence: sure

## Pointer-driven layout keeps following a captured pointer outside the container
- where: src/container-host/dom.ts:243 (observePointer)
- scenario: With pointer tracking enabled, press a descendant that captures the pointer during a drag, then move outside the container while still pressed. Captured pointermove events still bubble through the container, and pointerleave is deferred until capture ends. The strategy keeps receiving out-of-container coordinates, although the documented pointer input should be absent while outside.
- evidence: read
- severity: medium
- size: function
- cause: pointer event targeting used as geometric containment
- confidence: sure

## An excluded pinned child can send a fast reorder preview to the wrong slot
- where: src/container-host/compute.ts:143 (compute)
- scenario: Use a grid host that excludes X via includeChild, with childOrder [A, X, B, C] and X pinned at index 1. Preview moving A to the seam between X and B, at index 1 among the other visible store children. The fast path sees no pins and removes X from the seam count, returning rendered order [A, B, C]. The full pin projection has to place A at slot 2 and produces [B, X, A, C], which renders [B, A, C].
- evidence: read
- severity: medium
- size: function
- cause: fast-path pin check uses the renderer's filtered children
- confidence: sure

## Drag changes can leave a promoted preview pane at the wrong collapsed extent
- where: src/container-host/inputs.ts:116 (collapseKey)
- scenario: Preview moving one child of an auto-unsplitting group into its grandparent. Its remaining child is an empty container, so the preview renders that survivor in the group's slot. Use a collapse policy whose extent changes with the drag input, then update the drag while keeping the preview request fixed. The key checks the still-populated group and the incoming child, skips the promoted survivor, and keeps the cached extent even though a fresh preview run asks the policy about the survivor.
- evidence: read
- severity: medium
- size: function
- cause: collapse key ignores projected replacement children
- confidence: sure

## Reusing a preview request after updating its natural size leaves the old layout cached
- where: src/container-host/inputs.ts:88 (setPreview)
- scenario: A headless host previews an incoming shelf item with an explicit insertItem.natural of 100 by 50, reads the layout, then updates the same measurement object's width to 160 and resubmits the request. The saved preview shares the measurement object, so its equality check already sees 160 on both sides and the placement stays 100 pixels wide.
- evidence: read
- severity: medium
- size: function
- cause: cached preview snapshot aliases nested input
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 6 findings, files read: 5 -->
