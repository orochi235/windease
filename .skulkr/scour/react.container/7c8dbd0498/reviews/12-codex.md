## Rendering one changed child moves it ahead of earlier memoized siblings
- where: src/react/ParentContext.tsx:63 (useChildRegistry, snapshot)
- scenario: A preset container renders memoized panels A, B, C in that order under a nested LayoutScope with a stable value, with no explicit order keys. Update the parent and change only B's title prop. The parent clears the observations, B renders and records its ID, and A and C bail out. The snapshot puts B first and appends A and C, so order reconciliation moves B to the front even though its JSX position did not change.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations treated as full sibling order
- confidence: sure

## A CSS flow container still cedes drops as if it rendered a stack body
- where: src/react/Container.tsx:419 (StoreContainer)
- scenario: Switch a nested stack to `hints.render: 'flow'` while keeping its configured strategy, then drag over the edge of one of its now-visible CSS-arranged panes. If the enclosing target resolves a split at that point, the inner target hands the drop to the ancestor. The registration still reports `strategyId: 'stack'`, so the hit-test mistakes any child rectangle for a stack body even though this container is in flow mode.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: stack-specific hit-testing uses the configured strategy even in flow mode
- confidence: sure

## An armed seam can destroy a pane after its resize lock takes effect
- where: src/react/AffordanceHandle.tsx:105 (AffordanceHandle, permitsBury)
- scenario: Push a neighbor strip seam past its destroy threshold. A host listener responding to the same release sets `lock.resize` on an affected pane before the handle processes pointerup, while the rendered handle is still present. The host would reject resize dispatch against the new lock, but the handle's separate release path checks only arrange and destroy permission and unregisters the victim. A seam that is no longer permitted should refuse the commit.
- evidence: read
- severity: medium
- size: function
- cause: release bypasses the host's live resize-lock check
- confidence: sure

## A flow split preview stays at the old size when a pane reflows on its own
- where: src/react/Container.tsx:318 (FlowSplitPreview)
- scenario: Hold a split hover over a CSS-flow pane while an image inside the pane finishes loading and changes the pane's height. With a fixed container viewport and the pointer held still, the image can resize the pane without a React commit in the preview. The preview measures only in a layout effect, so its shade keeps covering the old half instead of following the pane.
- evidence: read
- severity: low
- size: function
- cause: split geometry refreshes only on React commits
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
