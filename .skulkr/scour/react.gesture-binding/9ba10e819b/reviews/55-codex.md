## Keyboard reveal misses a pane made visible by a change outside the focus scope
- where: src/react/RevealHandle.tsx:155 (revealAndFocus)
- scenario: Activate a workspace reveal with the keyboard. A host listener temporarily adds inert to a light-DOM ancestor outside the focus binding while the revealed pane mounts, then removes inert without moving focus or writing to the store. The retry initially rejects the wrapper, and the document-wide observer only watches children, so the revealed pane never receives focus and the pending listeners remain installed. The retry should notice when the wrapper becomes eligible.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: visibility observer excludes ancestors outside the binding
- confidence: sure

## A held workspace reveal can commit after its surviving endpoint is replaced
- where: src/react/Workspace.tsx:739 (Workspace permitsReveal)
- scenario: Start dragging a reveal handle beside a visible workspace root, then unregister and recreate that visible root with the same ID while its publication is delayed. Release before React commits the new layout. The hidden root keeps its lifecycle and the live reveal validator accepts the new neighbor by ID using the old measurement, so the press still shows the hidden root. A reveal should reject a replaced endpoint just as the workspace resize dispatch does.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reveal validation omits committed endpoint identities
- confidence: sure

## Page button clipping removes reachable resize area beside the button
- where: src/react/affordances.tsx:160 (clipPageBarHit)
- scenario: A forwarded page bar from a narrow inner layout overlaps just one end of a resize hit rectangle from another layer. When the button is at or above the resize depth, the helper clips the whole rectangle vertically as soon as their horizontal intervals overlap. A user dragging the resize handle beside the button, outside its horizontal interval, loses the hit target even though the button does not cover that point.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: partial horizontal overlap treated as full-width coverage
- confidence: likely

## A pending reveal can retake focus after the host explicitly blurs the handle
- where: src/react/RevealHandle.tsx:127 (revealAndFocus)
- scenario: Activate a reveal handle with Enter in a throttled store. While waiting for publication, the host explicitly calls blur on the still-mounted handle so the caret returns to the document body. No new control receives focus, so the reveal's focusin guard never cancels it. When the pane finally mounts, the pending reveal focuses it despite the intervening blur.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: focus ownership tracked only through focus entry
- confidence: sure

## Focus observation can stay attached to the old shadow tree after slot reassignment
- where: src/react/focus/FocusProvider.tsx:87 (usePaneFocusScope)
- scenario: Project pane wrappers through open shadow slots, then change their slot assignments through the DOM so they are projected through a different nested open shadow root without a React render. Move focus between two pane wrappers in that newly assigned root. Focus events whose target and related target retarget to the same host do not reach the provider, and its local listeners remain on the old root, so the model keeps the previous pane focused.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: shadow focus listeners only reconcile on React commits
- confidence: likely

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

<!-- done: 5 findings, files read: 9 -->
