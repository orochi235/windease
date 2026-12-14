## A separator announces its movement axis as its physical orientation
- where: src/react/AffordanceHandle.tsx:387 (AffordanceHandle)
- scenario: A horizontal strip puts a vertical gutter between two side-by-side panes. The strategy reports horizontal movement so Left and Right resize it, but the DOM announces a horizontal separator. It should announce a vertical separator while retaining the Left and Right bindings. A vertical strip has the inverse mismatch.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: line
- cause: movement axis passed through as separator orientation
- confidence: sure

## Speculative preset renders leave permanent entries in the child registry
- where: src/react/ParentContext.tsx:57 (useChildRegistry)
- scenario: An already mounted zone renders a new keyed panel inside Suspense in a transition. The panel reports its id during render, a descendant suspends, and the user chooses a different panel before the transition commits. The abandoned panel never installs its forget cleanup. Repeating with new IDs retains each abandoned entry and adds it to every snapshot, even though the shell filters those IDs out of the reconciliation.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: render-phase writes to a registry with commit-phase cleanup
- confidence: sure

## A partial rerender moves skipped siblings after the siblings that rendered
- where: src/react/ParentContext.tsx:65 (useChildRegistry)
- scenario: A plain zone declares A then B without numeric orders. A is memoized with unchanged props. An app rerender changes B's title without moving either child in JSX. The zone resets observations, B reports, and snapshot puts B before the retained A. Default reconciliation writes B,A to childOrder even though the JSX order is still A,B.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: partial render order treated as complete sibling order
- confidence: sure

## Hiding one pane can overwrite a concurrent size edit to an unrelated sibling
- where: src/react/AffordanceHandle.tsx:76 (AffordanceHandle)
- scenario: In a strip with neighboring panes A, B and C and overshoot set to hide, drag the A/B seam and arm B. Before releasing, a host control changes C's fixed width. The initial capture covered every sibling, and commitBury restores every changed size or share it captured, so it overwrites C's independent edit. If the host also locks C against resizing, the restoration can throw after writing earlier panes, leaving a partial transaction and B still visible.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout/seam-bury.ts
- size: design
- cause: rollback snapshot includes writes the gesture did not make
- confidence: sure

## Auto-measured containers drop leading overflow without a scroll ref
- where: src/react/Container.tsx:395 (StoreContainer)
- scenario: Mount an auto-measured desktop Container in a fixed-size overflow-auto wrapper without a scrollRef. An unclamped window at x=-40 reports 40 pixels of leading overflow. The auto-measured branch omits scrollExtentStyle, so the box gets no leading margin and the negative part cannot be scrolled into view. The fixed-viewport branch preserves the same overflow without a scroll ref.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/useContainerLayout.ts
- size: function
- cause: overflow extent tied to the optional scroll binding
- confidence: sure

## A container with no chrome silently discards its overlay and affordances
- where: src/react/Container.tsx:455 (StoreContainer)
- scenario: Mount a strip Container with a fixed viewport, overlay and affordances, leaving the optional chrome prop unset because the overlay draws the content. The layout still runs, but the early return suppresses the overlay callback and every gutter. Supplying an empty chrome map makes both appear.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: optional child renderer gates independent rendering options
- confidence: sure

## Split preview options silently disappear in CSS flow mode
- where: src/react/Container.tsx:465 (StoreContainer)
- scenario: Set the container's render hint to flow and enable splitOnDrop with splitPreview="element". Drag onto a child's split band. The drop target resolves the intent from the child's DOM rect and can commit the structural split, but the flow branch returns without drawing the promised half-slot preview.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/dnd/useDropPreview.ts
- size: design
- cause: split preview relies on strategy placements unavailable in flow
- confidence: sure

## A preview-hidden pane keeps its interactive controls in the tab order
- where: src/react/Container.tsx:552 (StoreContainer)
- scenario: Reorder a pane containing a button or text field and hold the drag over its own container so a preview is active. The source stays mounted with opacity zero and can retain a wrapper tab stop as well as its descendants' normal tab stops. Keyboard focus and accessibility navigation can still enter and operate the invisible controls while the ghost is displayed.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: preview suppression only changes paint
- confidence: sure

## Root keeps rendering a previous store after its store prop changes
- where: src/react/NodeRenderer.tsx:88 (Root)
- scenario: A host switches between two open documents by changing the Store passed to one mounted Root. RootList remains subscribed to the first document because the internal Provider captures the initial store. Root's public prop supplies a Store to render and never exposes the Provider's mount-only contract.
- evidence: read
- severity: medium
- fix: src/react/NodeRenderer.tsx
- size: function
- cause: Root forwards a live prop into a mount-only provider
- confidence: sure

## Flow geometry does not observe a pane that becomes visible after mount
- where: src/react/Container.tsx:345 (StoreContainer)
- scenario: In a fixed-height flow container, a pane starts hidden and then becomes visible. The commit measures it once, but the observer remains attached to the prior set of elements because the child key includes hidden IDs. If an image in the new pane then loads and pushes the fixed-size panes below it down, their observed sizes and the container size stay unchanged. Directional navigation continues using the old positions.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: flow observer key tracks membership instead of mounted panes
- confidence: sure

## Store-container chrome cannot identify the preview source from layout context
- where: src/react/Container.tsx:417 (StoreContainer)
- scenario: Custom chrome uses the public useLayoutContext hook to suppress its own portal for the pane being previewed. A same-container reorder makes layout placements prospective, but the context still reports an undefined previewSourceId. The portal stays visible even as the wrapper fades out. ZoneShell publishes the source ID for the equivalent preview.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: line
- cause: preview source omitted from layout context
- confidence: sure

## Files read
src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx
<!-- done: 10 findings, files read: 6 -->
