## Cross-zone split preview shades part of the target pane instead of the incoming slot
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag an imperative pane from zone A to the top edge of a pane in zone B with splitOnDrop and the default layout preview. The prospective layout contains the incoming pane's top half and moves the target pane to the lower half. Zone B does not yet render the incoming pane, so the shade falls back to halving the already-shrunken target and appears in its lower-half region. It should use the incoming pane's prospective rect and paint beside the target pane.
- evidence: read
- severity: medium
- size: function
- cause: shade geometry and paint ownership share a source-presence check
- confidence: sure

## Zoomed scroll frames suppress raised panes' flow paint rank
- where: src/react/presets/shell/PresetShell.tsx:313 (PresetShell)
- scenario: Place a Zone with a placed strategy, scrollRef, and view scale 0.5 in a flow Zone configured with raise on click. Overlap it with a sibling and click its exposed part. The outer frame wins the CSS z-index selection with its computed inner z-index of auto, so the newly raised rank never reaches its stacking box. The frame should take the flow rank when the caller supplied no z-index.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useContainerLayout.ts
- size: function
- cause: computed auto z-index treated as authored frame depth
- confidence: sure

## Flow Zone omits undrawn imperative children from its focus exclusions
- where: src/react/presets/zone/ZoneShell.tsx:180 (ZoneShell)
- scenario: Register and show a focusable imperative child under a CSS-flow Zone with no renderImperative prop. The child has no DOM and the geometry source answers undefined to isPlaced. A CSS-flow container Panel in the same situation explicitly reports false, so callers checking whether the host withheld this pane get different answers from the two presets.
- evidence: read
- severity: low
- size: function
- cause: geometry filtering only marks removed placements, and flow has no placements
- confidence: sure

## A nullable scroll element can leave a Zone without any layout viewport
- where: src/react/presets/zone/ZoneShell.tsx:72 (ZoneShell)
- scenario: A strip Zone uses its own sized box until an optional external scroller exists, passing the scroller element from a callback ref as scrollRef. When that value is null, a value accepted by ElementInput, the Zone observes null instead of its own box. With no fixed viewport, the strategy receives no size and the pane rects disappear. The Zone should use its own box while the external element is absent.
- evidence: read
- severity: medium
- size: function
- cause: undefined-only test for an optional element input
- confidence: sure

## Single-pane strip seams paint underneath the next pane
- where: src/react/presets/shell/SplitPreview.tsx:85 (presetAffordances)
- scenario: Render a two-pane horizontal strip in a Zone with built-in affordances and the default redistribute mode. The seam changes the first pane's size and straddles its right edge. It is assigned the first pane's CSS depth, while the equal strategy depths are expanded so the next pane paints higher. The next pane intercepts the seam's hit area on its side and can hide the whole handle when the row overlaps. The seam should retain a layer that keeps its hit area available.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx, src/react/affordance-hit.ts
- size: function
- cause: a strip seam with one affected pane is treated as a pane-owned control
- confidence: sure

## Zone accepts fit and unclipped combinations that silently do nothing
- where: src/react/presets/zone/Zone.tsx:34 (ZoneOptions)
- scenario: A caller renders a measured Zone with fit="contain" and no designed viewport, or sets unclipped without a fit. Both calls typecheck. The first never gets a fitting frame even though fit is declared to override view, and the second never changes clipping. Require a designed viewport for fit and a fit mode for unclipped so both configurations are rejected at compile time.
- evidence: read
- severity: low
- size: design
- cause: dependent view options declared independently
- confidence: sure

## A content-sized declarative pane loses measurement after a move out and back
- where: src/react/presets/shell/PresetShell.tsx:373 (PresetShell)
- scenario: Mount a content-height Panel in strip Zone A, move it in the store to Zone B, let the move settle, then move it back to A while its JSX stays mounted in A. The host in A releases its measurement on move-out. The JSX still supplies the same observe callback, id and sizing options throughout, so returning does not rebind the observer. The strategy in A uses fallback sizing even after the pane's content changes.
- evidence: read
- severity: medium
- size: function
- cause: natural measurement binding follows JSX scope without tracking store membership
- confidence: sure

## Child-order observation stays attached to a discarded shell after its wrapper shape changes
- where: src/react/presets/shell/PresetShell.tsx:206 (PresetShell)
- scenario: Host a nested Zone under a custom LayoutScope and change the scope from placed to flow without preserveChildBoxes. PresetShell switches from AbsoluteWrapper to its bare shell and React replaces the observed div. The registry effect depends on the stable ref object, so it observes the old element until unmount. A later DOM reorder of the replacement shell's memoized JSX children no longer updates the registry or store order.
- evidence: read
- severity: low
- size: function
- cause: registry binding depends on the ref object instead of its committed element
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 8 findings, files read: 6 -->
