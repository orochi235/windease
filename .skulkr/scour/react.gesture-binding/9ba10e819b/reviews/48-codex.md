## Revealing a workspace root without a focusable descendant leaves a focus retry installed
- where: src/react/RevealHandle.tsx:125 (revealAndFocus)
- scenario: Keyboard-activate a workspace reveal for a root containing only nonfocusable content. Its fallback root receives DOM focus, but revealedFocusTarget returns undefined. With the workspace still mounted and the caret resting on the fallback, the document listeners, MutationObserver and store subscription stay active and retry on subsequent mutations even though the reveal is finished.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus retry has no completion path after fallback-only success
- confidence: sure

## Workspace custom handles silently lose their dispatch completion callback
- where: src/react/Workspace.tsx:581 (Workspace dispatch)
- scenario: A custom renderer passes the fifth dispatch argument to react to an accepted resize, as allowed by AffordanceRenderArgs. The same renderer receives that callback in a Container. In a Workspace the resize writes the new size and the callback never runs.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: workspace adapter forwards only the first four dispatch arguments
- confidence: sure

## The default gutter grabs presses outside its documented hit width
- where: src/react/affordance-hit.ts:99 (hitArea)
- scenario: Render a plain 4px strip seam with the default settings. README.md describes an 8px hit area. The binding adds 4px on each side for a 12px hit area, so a click 3px beyond the painted seam goes to resize instead of the adjacent pane.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: README states the wrong total width for per-side padding
- confidence: sure

## Flow geometry misses panes rendered through an open shadow root
- where: src/react/focus/useFlowGeometry.ts:96 (useFlowGeometry measure)
- scenario: Render declarative flow panes into an open shadow root on their flow shell using a React portal. The pane wrappers are in the composed tree and the DOM focus adapter can find them, but childElementsForContainer only queries the shell's light DOM. The panes never get measured rects and are skipped by directional navigation and F6.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: flow child discovery uses light DOM instead of composed children
- confidence: sure

## Navigation can select a background pane while a modal dialog blocks DOM focus
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Open a native modal dialog from a pane with showModal() and press F6 inside the dialog. Background pane wrappers still pass the visibility checks because modal inertness has no inert attribute. FocusProvider can select a background pane in the store even though the browser refuses to move the caret there.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus eligibility ignores implicit inertness from modal dialogs
- confidence: likely

## A held click can activate the action of a replacement strategy
- where: src/react/affordances.tsx:497 (ClickAffordance)
- scenario: A custom strategy emits a native click button with ID `toggle`. Press and hold it while the host switches to a different strategy that also emits `toggle` for a different action. The keyed button stays mounted, so pointer release activates the replacement action. Dispatch resolves the ID against the new strategy and has no identity from pointerdown to reject the old press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native click survives reuse of an affordance ID across strategy replacement
- confidence: sure

## A workspace overflow change can leave a seam clickable over clipped content
- where: src/react/Workspace.tsx:554 (Workspace measurement effect)
- scenario: A fixed-size frame around one root changes from overflow visible to overflow clip through a stylesheet rule, with neither root moving or changing size. The workspace stored the old frame clip. Its resize and scroll observers get no event, so its seam can still draw and catch pointer presses in the now-clipped part until a separate workspace update happens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: workspace measurement has no invalidation for clip-only CSS changes
- confidence: likely

## A focused flow pane keeps the tab stop after shrinking to zero
- where: src/react/focus/FocusProvider.tsx:357 (FocusProvider recompute)
- scenario: Focus one of two panes in a CSS flow container, then shrink its wrapper to zero width without setting display none. useFlowGeometry drops the zero-width rect and the wrapper still passes the DOM visibility check. The missing rect is treated like a transient preview, so the collapsed pane keeps tabIndex 0 and the other navigable pane stays at -1.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: missing measurements are treated as previews even when a flow pane measured zero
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

<!-- done: 8 findings, files read: 9 -->
