## A nested workspace reveal can skip the focus handoff entirely
- where: src/react/reveal-focus.ts:237 (revealAndFocus)
- scenario: Put workspace B inside a focus binding for store A, with its own Store provider and no focus binding of its own. Keyboard activation shows B's hidden root, but the closest DOM focus root belongs to A. watchFocusRoot cancels the request for the store mismatch, so neither B's root nor its first focusable pane gets the handoff. A workspace without its own binding should use the workspace-local handoff.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM focus-root lookup ignores store ownership
- confidence: sure

## A zoomed-out absolute container loses its authored size transitions
- where: src/react/zoomed-footprint.ts:181 (Footprint.settle)
- scenario: Use zoomedScroll on an absolutely positioned Container at scale 0.75 and change its authored width with a width transition. The footprint code installs a zero-duration width transition before checking position, then skips every footprint write because the box is absolute. The width snaps for as long as the view stays below scale 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition suppression precedes the in-flow eligibility check
- confidence: sure

## Resizing a quarter-turned workspace root writes the wrong dimension
- where: src/react/workspace-measure.ts:286 (measure)
- scenario: Rotate a 200 by 100 workspace root by 90 degrees and put a horizontal resize seam beside its resulting 100-pixel-wide box. measure reports scaleX as 100/200 and the width writer changes CSS width to follow the seam. The visible horizontal extent is controlled by CSS height, so the dragged edge stays in place while the root changes vertically.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: projected bounding-box axes treated as local size axes
- confidence: sure

## A bound reveal can take provisional focus to a different workspace
- where: src/react/reveal-focus.ts:190 (revealAndFocus)
- scenario: Render two workspaces under one focus binding, with the first workspace belonging to an inner Store provider without a focus binding of its own. Both stores can use the same root id. Reveal that root in the second workspace while its first pane is suspended. The provisional lookup searches the entire focus binding and accepts the first visible matching WorkspaceRoot, so focus can land in the other workspace until the intended pane mounts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bound fallback lookup omits the workspace eligibility check
- confidence: sure

## A zoomed footprint misses selector changes driven by a sibling's inline style
- where: src/react/stylesheet-watch.ts:249 (watchComputedStyle)
- scenario: A fixed-size zoomed flex item uses a CSS rule such as .marker[style*="--expanded"] ~ .frame .zoomed { margin-bottom: 20px }. Set --expanded inline on the preceding fixed-size marker. The rule changes the authored bottom margin, but no observed border box changes and the watcher drops the sibling's style mutation. The held inline margin keeps the old footprint until an unrelated refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assumes off-ancestor inline styles can affect layout only through box sizes
- confidence: sure

## A calculated negative clip radius becomes a positive seam allowance
- where: src/react/workspace-clip-path.ts:63 (oval)
- scenario: A 100 by 100 clipping frame uses circle(calc(20% - 100px)). The CSS radius is nonnegative and the mixed-unit calculation clamps to zero when resolved against this frame. The measurement instead evaluates it to -80px, then Math.hypot turns that into an 80px radius. A workspace seam can remain visible and interactive next to a root the clip has eliminated.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing nonnegative range clamp on calculated CSS radii
- confidence: sure

## A reveal misses a pane mounted into a newly attached shadow root
- where: src/react/reveal-focus.ts:155 (revealAndFocus)
- scenario: Keyboard-reveal a workspace root containing an already-connected custom-element host. After the provisional root takes focus, lazy custom-element registration attaches an open shadow root to that host and React portals the existing focusable pane's wrapper there. Attaching the shadow root makes no mutation in the observed document or existing shadows, and the pane was already registered in the store. The handoff never discovers the new tree and expires with focus still on the fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow discovery depends on a notification from a previously observed tree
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

<!-- done: 7 findings, files read: 13 -->
