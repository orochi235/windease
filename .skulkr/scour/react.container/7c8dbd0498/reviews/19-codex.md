## A memoized sibling can jump behind a sibling that re-rendered
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: A declarative Zone uses default sibling sorting with two equal-order children A and B. The Zone shell re-renders while A is memoized with unchanged props and B receives new props. The shell resets observations, only B observes its position, and the snapshot reports B,A even though the JSX still says A,B. The parent can commit the reversed child order.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations are treated as a complete order prefix
- confidence: sure

## A cross-parent insertion goes to the end of a flow container with raising enabled
- where: src/react/Container.tsx:578 (StoreContainer)
- scenario: A CSS-flow Container with raise enabled displays A,B. Move a child from another parent into index 1. The store emits node.moved and publishes A,new,B, but the flow renderer appends new to its cached slots and displays A,B,new. Subsequent renders keep that wrong order, so the visible result disagrees with the committed insertion index.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: slot cache refresh listens only to same-parent reorder events
- confidence: sure

## Flow split previews can be covered by the pane they shade
- where: src/react/Container.tsx:335 (FlowSplitPreview)
- scenario: Use a flex or grid flow Container with raise enabled and opaque pane chrome, then hover a split over the second pane. The pane paints at z-index 1 or higher, while the preview is forced to z-index 0. The split is accepted but its shaded half is behind the pane.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the preview discards the target pane's stacking depth
- confidence: sure

## Click-raise has no visual effect on ordinary block-flow panes
- where: src/react/Container.tsx:604 (StoreContainer)
- scenario: A CSS-flow Container uses ordinary block children with overlapping negative margins and raise set to click. Clicking the exposed portion of the earlier pane raises it in the store, but the wrapper is statically positioned and is neither a flex nor grid item. Its z-index is ignored and the later pane still paints over it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the renderer sets depth on boxes that do not honor z-index
- confidence: sure

## Changing a node's chrome implementation can violate React's hook order
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: A host switches the handler for the same panel kind from a compact chrome function using useState to an expanded chrome function using useState and useEffect. ChromeSlot explicitly supports handlers with hooks, but its key stays the same when the handler changes. React sees different hook counts on the same fiber and throws while rendering the panel.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: different chrome implementations share one hook owner
- confidence: sure

## An armed destroy seam can still close a pane after a resize lock takes effect
- where: src/react/AffordanceHandle.tsx:114 (AffordanceHandle)
- scenario: Arm a strip's destroy seam, then have the host resize-lock one affected pane before release. When publication is throttled and the old seam is still mounted, a release with no additional movement commits destruction. The gesture checks the truth-side arrange and destroy locks, but skips the truth-side resize lock that would suppress the affordance and reject its next drag dispatch.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bury commit omits the dispatch path's affected-pane lock check
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
