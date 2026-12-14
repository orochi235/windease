## A clipped quantized gutter jumps when the pointer starts dragging it
- where: src/react/AffordanceHandle.tsx:222 (AffordanceHandle)
- scenario: Scroll a stepped strip until a nonsticky gutter's padded hit area overlaps the frozen pane while the visible gutter remains just outside it. Press the exposed gutter and drag. The grab offset uses the center of the asymmetrically clipped hit box, and the stepped reducer subtracts that offset to locate the track center. The clipping displacement biases the snap threshold. The grab offset should preserve the pointer's distance from the strategy's track center.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: grab offset measured from clipped hit-box center
- confidence: likely

## A split preview stays at the old position of a sticky pane
- where: src/react/Container.tsx:588 (StoreContainer)
- scenario: Scroll a container with a sticky pane and use `splitOnDrop` with `splitPreview="element"`. Hover the edge of the visible sticky pane. The child wrapper uses the stuck rect, but the split overlay uses the original placement and can paint over another pane or outside the viewport. The overlay should use the same scroll-adjusted placement as its target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted sticky geometry argument
- confidence: sure

## A parent render moves skipped memoized children behind siblings that rendered
- where: src/react/ParentContext.tsx:59 (useChildRegistry.snapshot)
- scenario: Render two same-order panels in a zone, with the first wrapped in React.memo and the second plain. Rerender the zone with the same panel order and unchanged props for the memoized panel. The second panel calls observe, the first retains only its committed entry, and snapshot emits the second panel first. The zone then reconciles childOrder to the reverse of the JSX order despite neither panel moving.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial observations take precedence over committed sibling positions
- confidence: sure

## An armed seam can destroy a pane after the container is locked
- where: src/react/AffordanceHandle.tsx:100 (AffordanceHandle)
- scenario: Arm a strip's `overshoot: 'destroy'` seam, then let the application set `lock.arrange` on the container in a pointerup capture handler before the seam receives the release. ContainerHost would already refuse another resize, but the still-mounted handle checks only the victim's destroy permission and unregisters it. Release should revalidate that the current seam is allowed before destroying the pane.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/useContainerLayout.ts, src/container-host/strategy-calls.ts
- size: function
- cause: release uses rendered affordance and checks only the victim lock
- confidence: sure

## An element split preview can paint underneath the pane it should cover
- where: src/react/Container.tsx:681 (StoreContainer)
- scenario: Enable `splitOnDrop` and `splitPreview="element"` on a desktop container whose panes have opaque backgrounds. Drag over a window's split band. The pane has a positive z-index from its placement, while the preview is an absolutely positioned sibling with automatic stacking. The preview is hidden behind the pane instead of shading the proposed half.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview overlay omits stacking depth
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
