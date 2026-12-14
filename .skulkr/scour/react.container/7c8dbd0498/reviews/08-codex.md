## Memoized children jump behind siblings on an unrelated parent render
- where: src/react/ParentContext.tsx:59 (useChildRegistry)
- scenario: An unpinned Zone in default sort mode contains a memoized Panel A followed by an ordinary Panel B, both with the same order and stable props. When the Zone rerenders and A bails out, reset clears the observations and only B observes again. Snapshot emits B before A and reconciliation physically reorders the panes, although their JSX positions stayed the same.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations replace committed sibling order
- confidence: sure

## Toggling fit remounts every pane and leaves flow geometry observing the old box
- where: src/react/Container.tsx:458 (StoreContainer)
- scenario: Turn on fit for an already mounted fixed-viewport Container. Inserting the frame above LayoutScope replaces the existing subtree, resetting local chrome state such as an input draft. In flow mode, useFlowGeometry's observer effect holds the previous element until one of its dependencies changes, so subsequent DOM-only changes can also leave keyboard geometry stale when the derived view stays the same.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: design
- cause: conditional ancestor changes the identity of the layout subtree
- confidence: sure

## Element split previews miss sticky panes after scrolling
- where: src/react/Container.tsx:588 (StoreContainer)
- scenario: Set splitOnDrop and splitPreview="element" on a horizontally scrolling strip with a sticky pane. Scroll the pane past its original position and drag over its visible split band. The child wrapper uses stuckRect, but the preview helper receives only the raw placements and shades half of the old slot, which can be completely offscreen.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: split preview omits the sticky insets and current scroll
- confidence: sure

## A seam can still close a pane after its parent is locked against arrangement
- where: src/react/AffordanceHandle.tsx:100 (AffordanceHandle commit callback)
- scenario: Arm a destroy seam, then have an application pointerup capture listener set lock.arrange on the container before the handle receives pointerup. The rendered handle is still armed because the store notifies on a microtask. Its commit checks the victim's destroy permission but bypasses the host's arrange check and destroys the pane.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx
- size: function
- cause: bury commit bypasses live container permission checks
- confidence: sure

## Escape during a resize in a portaled iframe escapes the cancellation listener
- where: src/react/AffordanceHandle.tsx:313 (AffordanceHandle)
- scenario: Render a resizable container into a same-origin iframe through a React portal. Press and hold a gutter, arm a close, press Escape while keyboard focus remains in the frame, then release. The Escape listener is registered on the application's window, so it misses the frame's key event and the release can still close the pane. The fallback release watcher likewise listens to the wrong window if pointer capture fails.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: global window used for listeners owned by a handle's document
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
