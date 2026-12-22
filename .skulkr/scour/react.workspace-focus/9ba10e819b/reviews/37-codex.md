## Tracking unchanged stylesheet trees can discard a pending stylesheet edit
- where: src/react/stylesheet-watch.ts:52 (watchStylesheets)
- scenario: A host edits the text of an inline style in the document head in the same turn as a focus subtree change that triggers FocusProvider's observeVisibility before the stylesheet observer delivers → follow disconnects the observer even on retained targets, dropping the head edit. The inline edit has no subsequent load event to trigger the stylesheet-specific geometry refresh.
- evidence: read
- severity: medium
- size: function
- cause: observer resets without checking the target set or draining records
- confidence: sure

## A delayed binding teardown can orphan the replacement store's node
- where: src/react/useNodeBinding.ts:428 (useNodeBinding)
- scenario: Swap a Provider's store while preserving the React identity of a Zone with rehome and a separately mounted Panel whose explicit parentId names that zone. The old Zone teardown is deferred while React registers that Zone in the new store. Its microtask then compares the old node against the new lifecycle ref, skips unregistering the old Zone, and clears the new lifecycle ref. The new Zone consequently fails its ownership check on reconciliation and eventual unmount as well.
- evidence: read
- severity: medium
- size: design
- cause: deferred teardown reads and clears ownership shared across effect generations
- confidence: sure

## Zooming out drops a stylesheet-defined flex basis
- where: src/react/useContainerLayout.ts:793 (useZoomedScrollFrame)
- scenario: Put a scroll-enabled placed Container in a flex row with a stylesheet class that sets flex-basis: 320px and switch its view scale to 0.5 → the outer wrapper becomes the flex item and uses flex-basis: auto, while the class stays on the absolutely positioned inner box. The authored basis is preserved when provided through style but lost when supplied by the stylesheet.
- evidence: read
- severity: medium
- size: function
- cause: computed frame item styles omit flexBasis
- confidence: sure

## Replacing a revealed workspace root can strand keyboard focus
- where: src/react/reveal-focus.ts:218 (revealAndFocus)
- scenario: Without a FocusProvider, activate a workspace reveal button. The root wrapper appears and takes focus while a lazy focusable descendant is pending. A host changes the wrapper's React key while preserving the store node, then mounts the descendant inside the new wrapper. The handoff keeps searching the detached wrapper, so it expires with the caret lost instead of taking focus into the replacement wrapper.
- evidence: read
- severity: medium
- size: function
- cause: cached fallback is never revalidated after DOM changes
- confidence: sure

## Workspace seam clipping ignores overflow-clip-margin
- where: src/react/workspace-measure.ts:261 (measure)
- scenario: Wrap workspace roots in a host frame with overflow: clip and overflow-clip-margin: 12px, then place a seam in the visible 12px strip past the frame's padding edge → the workspace clips the seam at the padding edge even though the browser paints the adjoining roots there.
- evidence: read
- severity: low
- size: function
- cause: overflow clip edge is always treated as the padding edge
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts

<!-- done: 5 findings, files read: 12 -->
