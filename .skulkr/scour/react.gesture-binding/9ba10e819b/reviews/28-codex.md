## Keyboard reveal stops looking for focus before a throttled pane can mount
- where: src/react/RevealHandle.tsx:78 (revealAndFocus)
- scenario: Hide a workspace root containing a store-rendered editor and let the hidden state publish. Reveal it with Enter in a store with a 400 ms lifecycle dwell, a value supported by the Throttling story. Truth changes immediately, but the root and editor cannot become visible until publication. Ten retries at 60 Hz expire while the reveal button is still present. When publication removes it, the caret falls to the body instead of moving into the editor or onto the revealed root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame-count timeout ignores lifecycle publication
- confidence: sure

## A page bar can remove the entire hit target of a partly visible resize edge
- where: src/react/affordances.tsx:329 (AffordanceLayer)
- scenario: Put an unclamped resizable desktop window in a paged layout and let its south resize edge straddle the bottom bar. For an edge at x=0–90 and y=76–82 with a full-width bar beginning at y=80, the overlap falls into the clipUnderBand branch. That branch subtracts along x, leaving zero width even though the upper four pixels of the edge are outside the bar. The visible portion above the bar should still take a pointer press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar clipping removes the cross-axis span
- confidence: sure

## Separate pane overflow frames erase the workspace seam at their shared edge
- where: src/react/Workspace.tsx:307 (affordanceClip)
- scenario: Place two adjacent workspace roots in separate side-by-side overflow-hidden frames, each filling its frame, with a seam declared between the roots. If the left clip ends at x=200 and the right starts there, both endpoints reach the boundary and the core supplies a seam at x=198–202. The binding intersects the endpoint clips to a zero-width box, then drops the entire seam including keyboard access. A seam drawn in the outer workspace should remain operable at the shared boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint clips intersected on the resize axis
- confidence: sure

## Moving focus between panes in one shadow root leaves model focus on the old pane
- where: src/react/focus/FocusProvider.tsx:112 (FocusProvider)
- scenario: Portal two focusable pane wrappers into the same open shadow root under the provider, as supported by the shadow portal focus path. Focus the first pane and then Tab or call focus on a control in the second pane. For the internal A-to-B focus change, target and relatedTarget retarget to the same host, so focusin does not reach the provider's outer element. The model still selects A while the caret is in B. Composed-path inspection works for entry into the shadow root but cannot observe this internal transition.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: design
- cause: focus events observed only outside the shadow root
- confidence: sure

## Directional navigation stops at an unavailable DOM pane instead of reaching an available one
- where: src/react/focus/FocusProvider.tsx:381 (FocusProvider)
- scenario: Use the retained-rect setup in the focus tests with A, unavailable B, and visible C aligned left to right. F6 filters B before resolution, but ArrowRight supplies the original geometry. The resolver picks the closer B and the post-resolution wrapper check rejects it, so the caret stays on A despite C being available in that direction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: DOM availability filter applied only to cycling
- confidence: sure

## Replacing a custom workspace resize gesture can leave its old pane marked as armed
- where: src/react/affordances.tsx:227 (AffordanceLayer)
- scenario: A custom workspace renderer uses its onArm callback during a drag. While the drag is held, switch the same pair's seam from sizes='before' to sizes='after', for example when a responsive layout switches which column flexes. The gesture identity changes and its keyed renderer unmounts, but the affordance ID stays the same. Cleanup removes the active gesture and retains the armed victim, leaving the root marked after the old gesture is gone. Arm cleanup should follow the same identity as active cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arm bookkeeping uses the affordance ID instead of the gesture key
- confidence: sure

## Paint containment leaves workspace handles over clipped-away pane content
- where: src/react/Workspace.tsx:235 (measure)
- scenario: Put the left root in a 160 px frame with contain: paint and default visible overflow, let its 200 px box extend past that frame, and place its neighbor at the box's logical boundary. Paint containment clips the pane at the frame edge, but the measured clip treats the frame as open. The outer workspace still renders an operable seam at the clipped-away boundary. The seam should respect that frame just as it respects an overflow-hidden frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping detection only checks overflow
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 7 findings, files read: 9 -->
