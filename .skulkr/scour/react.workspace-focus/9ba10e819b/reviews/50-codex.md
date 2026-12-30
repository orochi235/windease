## A zoomed-out absolute container loses its authored size transitions
- where: src/react/zoomed-footprint.ts:181 (Footprint.settle)
- scenario: Render an absolute Container with an attached scrollRef, view scale below 1, and transition: width 300ms. Changing its viewport width snaps because holdTransitions appends a zero-duration width transition before settle checks whether the element is in flow. The absolute box receives no footprint adjustment and should retain its authored transition.
- evidence: read
- severity: low
- size: function
- cause: transition suppression runs before the footprint applicability check
- confidence: sure

## A transformed workspace root can diverge from the seam's committed size
- where: src/react/workspace-measure.ts:286 (measure)
- scenario: Give a 200px by 100px WorkspaceRoot transform: skewX(30deg) and resize it with an x seam. Its projected width is about 258px, so the measured ratio is about 1.29. Committing a projected width of 300px writes about 233px of CSS width through writeDraggedSize, which draws about 291px because the skew still adds the same 58px from the unchanged height. The rendered edge should move to the committed extent.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: projected bounding-box extent treated as a multiplicative axis scale
- confidence: sure

## A negative resolved xywh width can create a nonempty clip
- where: src/react/workspace-clip-path.ts:143 (clipPathBounds)
- scenario: At a responsive width of 100px, clip-path: xywh(50px 0 calc(10% - 30px) 100%) has a width clamped to zero by CSS. The parser forwards -20px into transformedBounds, which normalizes the corner coordinates into a 20px-wide box extending left from x=50. A seam crossing that box can remain operable although the CSS shape has zero area.
- evidence: read
- severity: low
- size: line
- cause: nonnegative CSS dimensions are passed to geometry without used-value clamping
- confidence: likely

## A workspace reveal can hand the caret to a different workspace under the same focus provider
- where: src/react/reveal-focus.ts:190 (revealAndFocus)
- scenario: Render two Workspaces under one FocusProvider. Both can render a WorkspaceRoot with the same store root ID. Hide the root, then reveal it from the second workspace's keyboard handle. If the first workspace's box precedes the second in DOM order, the binding branch searches the entire provider for the first visible matching box and focuses it. The unbound branch already limits that lookup to the workspace that owns the handle.
- evidence: read
- severity: medium
- size: function
- cause: focus-provider lookup omits the workspace ownership predicate
- confidence: sure

## Reveal misses a pane shown by a checkbox state change
- where: src/react/reveal-focus.ts:235 (revealAndFocus)
- scenario: A revealed pane mounts with visibility:hidden while a loading checkbox is unchecked. Its stylesheet uses :checked to make it visible when the host updates the checkbox's checked property and dispatches change without moving focus. This produces no attribute mutation or CSS transition. The handoff never retries and expires even though its pane became eligible.
- evidence: read
- severity: low
- size: line
- cause: reveal leaves the style watcher's state event list empty
- confidence: sure

## A zoomed footprint misses a selector update driven by a sibling's style attribute
- where: src/react/stylesheet-watch.ts:249 (watchComputedStyle)
- scenario: A zoomed Container has a fixed-size box inside a fixed-size scroller. The host toggles a preceding marker's inline style and uses a sibling selector keyed on .marker[style] to give the zoomed container an extra margin. watchComputedStyle drops the marker's mutation, and a margin-only change does not resize the observed border boxes. The important margin overlay keeps the old footprint until an unrelated refresh.
- evidence: read
- severity: low
- size: function
- cause: sibling inline style mutations assumed to affect only observed box sizes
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

<!-- done: 6 findings, files read: 13 -->
