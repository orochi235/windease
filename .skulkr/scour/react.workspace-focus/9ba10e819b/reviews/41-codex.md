## An asynchronously revealed pane can become eligible without waking the focus handoff
- where: src/react/reveal-focus.ts:21 (ELIGIBILITY)
- scenario: A revealed pane is mounted with a wrapper hidden by a rule such as `[data-loading="true"] { visibility: hidden }`. The load completes and React changes only `data-loading` on the wrapper. The handoff never retries and expires, leaving focus on the fallback or body even though the pane became eligible within the deadline.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: line
- cause: attribute allowlist excludes attributes used by host visibility rules
- confidence: sure

## A workspace without a focus binding can end the handoff on another store's pane
- where: src/react/reveal-focus.ts:243 (revealAndFocus)
- scenario: A revealed workspace root contains an embedded Provider whose visible pane uses the same ID as a pane in the workspace's store. If the embedded pane comes first in DOM order while the workspace's own wrapper is loading, the raw selector accepts the embedded pane as evidence that the target mounted. The handoff focuses the ID in the outer store and stops waiting before its actual wrapper mounts.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: line
- cause: unbound wrapper lookup omits the renderer ownership check
- confidence: sure

## Computed-style tracking keeps the old ancestor after a slot reassignment
- where: src/react/stylesheet-watch.ts:103 (watchComputedStyle)
- scenario: A zoomed Zone's host frame is reassigned from one named slot to another in the same custom element. Its DOM element stays mounted. The attribute observer is attached only to the original composed ancestors, so a later class change on the new slot's frame can change the Zone's computed margins without causing a footprint refresh when the observed box sizes stay fixed.
- evidence: read
- severity: low
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: composed ancestry is captured once
- confidence: likely

## A workspace handoff assumes its fallback still has DOM focus after being hidden
- where: src/react/reveal-focus.ts:250 (revealAndFocus)
- scenario: In a workspace without a focus binding, keyboard-reveal a root whose pane is loading. Its root wrapper takes provisional focus, then a loading class temporarily hides that same wrapper and the browser drops focus to the body. The wrapper becomes visible again with the pane before expiry. The handoff focuses the store node but skips moving the DOM caret because the fallback element still exists.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: function
- cause: fallback existence is used as proof of caret ownership
- confidence: sure

## A scrollbar with no remaining client area is treated as visible clip space
- where: src/react/workspace-measure.ts:206 (measure)
- scenario: A nested overflow frame is reduced to a short strip while a non-overlay horizontal scrollbar occupies all of its inner height. The root's border box still has height and `clientHeight` is zero, but the fallback substitutes the frame's border-adjusted height, including the scrollbar. A seam can be drawn and receive input where the frame shows no root content.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: a valid zero client size is confused with unavailable metrics
- confidence: sure

## A reflected clip frame uses the wrong border edge under a common rotation
- where: src/react/workspace-measure.ts:169 (measure)
- scenario: Put a workspace inside a 90-degree rotated host and apply `scaleX(-1)` to an internal overflow frame with a wide left border. In workspace coordinates the frame is reflected but axis-aligned. Both screen-space scales are reported positive for the rotation, so the clip insets the unreflected left edge. The seam can disappear at an exposed edge or extend into the clipped part.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts
- size: function
- cause: reflection signs come from screen-space scales instead of the relative transform
- confidence: sure

## Overflow clipping of the workspace ignores its overflow clip margin
- where: src/react/workspace-measure.ts:300 (measure)
- scenario: Give the workspace `overflow: clip; overflow-clip-margin: 20px` and lay out two roots whose seam is 10px beyond the workspace's content edge. The roots can still paint there, but their measured rectangles and seam clip are cut back to the content box. The user loses the separator while both sides are still visible.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: the workspace is clipped to its budget instead of its resolved overflow edge
- confidence: sure

## A clip-path can leave an operable seam in a fully clipped region
- where: src/react/workspace-measure.ts:247 (measure)
- scenario: A host applies a triangular `polygon()` clip to an intermediate frame holding both roots. Put the seam near the far right of the triangle's bounding box and the adjacent roots in the bottom half, where the taper removes both edges. The measured clip is still the entire bounding rectangle, so the separator and hit target remain operable over the clipped-out roots.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts, src/react/workspace-clip-path.ts, src/react/Workspace.tsx, src/workspace.ts
- size: design
- cause: clip-path bounds are treated as the visible region
- confidence: sure

## A snapshot restored from a registration listener can orphan the new preset node
- where: src/react/useNodeBinding.ts:363 (useNodeBinding)
- scenario: A one-shot `node.registered` listener snapshots the newly mounted preset and restores the snapshot into the same store before `registerNode` returns. The restore callback still sees no mounted owner. After the call returns, the binding records the original lifecycle, declines to claim the restored node, and skips removing it on JSX unmount.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: ownership becomes visible only after synchronous registration event delivery
- confidence: sure

## A zoomed scroll footprint disables unrelated transitions until zoom is reset
- where: src/react/zoomed-footprint.ts:213 (Footprint.holdTransitions)
- scenario: A scroll-bound Zone has `transition: all 150ms ease` to animate hover color. Zoom out and hover the Zone. The footprint's important inline transition property is now `transform` and stays in force for the entire zoom, so the color snaps even after measurement settles.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: global transition suppression persists past measurement
- confidence: sure

## Correcting flex height can discard an unchanged flex width
- where: src/react/zoomed-footprint.ts:197 (Footprint.settle)
- scenario: A scroll-bound Zone is a stretched item in a horizontal flex row and has `width: 100px; flex: 0 0 200px`. Zooming out adjusts the bottom margin and changes the stretched height while width is still 200px. The footprint freezes only height and then sets flex basis to auto, making the layout width 100px and moving the adjacent item.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: flex basis is overwritten after deciding which dimensions to preserve
- confidence: sure

## Releasing a zoom footprint can overwrite a newly authored margin
- where: src/react/zoomed-footprint.ts:55 (StyleOverlay.strip)
- scenario: A Zone starts with inline `margin: var(--zone-gap)`. While it is zoomed out, React adds an explicit `marginLeft` and the zoom is reset in the same commit. An unchanged footprint longhand still has the original shorthand in its restoration entry. Reapplying that shorthand overwrites the new left margin even though the left overlay itself detects React's update and leaves it alone.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: function
- cause: shorthand restoration overwrites independently changed longhands
- confidence: likely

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

<!-- done: 11 findings, files read: 13 -->
