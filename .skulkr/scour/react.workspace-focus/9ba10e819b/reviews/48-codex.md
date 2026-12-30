## A newly mounted explicit child can be rehomed out of its replacement Zone
- where: src/react/useNodeBinding.ts:346 (useNodeBinding)
- scenario: Rekey a Zone with rehome={archive}, keep one separately rendered Panel explicitly parented to that Zone, and mount a second explicitly parented Panel in the same commit. The retained Panel makes the old Zone defer teardown. The new Panel registers under the outgoing Zone because its parent comes from the parentId prop. Teardown then rehomes the new Panel to the archive. An explicit child mounted in that commit should attach to the replacement Zone with the requested ID.
- evidence: read
- severity: medium
- size: function
- cause: pending parent teardown checked only for context children
- confidence: sure

## Moving the provisional reveal root outside its workspace can redirect focus
- where: src/react/reveal-focus.ts:186 (revealAndFocus)
- scenario: Reveal a workspace root with a delayed focusable child and no enclosing FocusBinding. While the provisional root holds the caret, the host moves that element to a different workspace without changing its data-workspace-root attribute, for example by reassigning it to a slot. When the child becomes eligible, the pending handoff can select it under the other workspace. The cached root should be revalidated against the same workspace and renderer checks used to find it.
- evidence: read
- severity: low
- size: function
- cause: cached root checked only for connection and ID
- confidence: sure

## Hover-driven visibility changes can leave keyboard reveal waiting until it expires
- where: src/react/reveal-focus.ts:235 (revealAndFocus)
- scenario: Keyboard-reveal a pane whose host uses visibility:hidden until the pointer leaves an overlapping toolbar via :hover. Move the pointer off the toolbar while the handoff is pending and without clicking. The pane becomes eligible without any DOM mutation, CSS transition or store publication. The watcher never retries and the pane misses focus.
- evidence: read
- severity: low
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: pointer-driven CSS state has no retry event
- confidence: sure

## A quarter-turned workspace root resizes along the wrong axis
- where: src/react/workspace-measure.ts:286 (measure)
- scenario: Give a non-square WorkspaceRoot a 90-degree rotation relative to its workspace. A vertical seam that changes the root's horizontal extent gets scaleX = drawn width / CSS width, even though the drawn width comes from CSS height. For a 200 × 100 box, the current 100px drawn width is treated as a 0.5× scale. Dragging to 120px writes CSS width 240px and leaves the drawn width at 100px. The drag should change the dimension that controls the horizontal extent.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: bounding-box ratios assume corresponding CSS and workspace axes
- confidence: sure

## Zooming out disables authored size transitions even on out-of-flow boxes
- where: src/react/zoomed-footprint.ts:181 (Footprint.settle)
- scenario: Put an absolutely positioned Container with a scroller at view scale 0.5 and give it transition: width 200ms. Changing its authored width jumps straight to the new value. The footprint skips writing any sizes or margins because the box is out of flow, but it has already installed a zero-duration width transition and keeps that override until zoom returns to 1 or the box unmounts.
- evidence: read
- severity: medium
- size: function
- cause: transition suppression runs before checking whether the box has a footprint to adjust
- confidence: sure

## Overflow on an ordinary inline ancestor can incorrectly clip a workspace seam
- where: src/react/workspace-measure.ts:231 (measure)
- scenario: Wrap a tall inline-block WorkspaceRoot in a host div that uses display:inline and overflow:hidden, with the root moved down by relative positioning. Overflow on the non-replaced inline ancestor does not clip the root. The measurement treats the inline ancestor's box as an overflow clip and can shorten or remove the seam along the still-visible root.
- evidence: read
- severity: low
- size: line
- cause: overflow clipping applied to non-replaced inline boxes
- confidence: sure

## A shadow root attached after reveal can stay invisible to the focus handoff
- where: src/react/reveal-focus.ts:154 (revealAndFocus)
- scenario: An already registered pane mounts its DOM inside an existing custom-element host. After keyboard reveal, the host finishes loading and attaches an open shadow root and renders the pane in it without changing the light DOM or store. The handoff's first scan saw no shadow root, and attaching and populating it delivers no mutation to any observed tree. Focus never retries before expiry even though the wrapper is now visible.
- evidence: read
- severity: low
- size: design
- cause: shadow discovery depends on notifications from already observed trees
- confidence: sure

## A bound workspace reveal can give its provisional caret to another workspace
- where: src/react/reveal-focus.ts:190 (revealAndFocus)
- scenario: Put two workspaces under the same FocusBinding DOM boundary, with the first using its own store through a nested Provider without another focus boundary. Give both workspaces the same root ID. Reveal that root from the second workspace while its pane is still mounting. The binding-wide fallback search accepts the earlier visible matching WorkspaceRoot from the first workspace and focuses it. It should identify the root belonging to the workspace and store that own the reveal.
- evidence: read
- severity: medium
- size: function
- cause: bound root lookup omits renderer and workspace ownership checks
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
src/react/zoomed-footprint.ts

<!-- done: 8 findings, files read: 13 -->
