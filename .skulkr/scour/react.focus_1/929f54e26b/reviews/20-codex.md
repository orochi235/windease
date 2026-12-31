## Arrow navigation ignores the active wrapper when a hidden copy comes first
- where: src/react/focus/domFocusAdapter.ts:345 (focusWrapperId)
- scenario: Render the same pane in two views inside one FocusProvider, with the first view CSS-hidden. The roving stop and model focus select the visible copy through visibleFocusWrapper. When the user presses an arrow, Home, End, or Shift+Arrow on that copy, focusWrapperId compares it with the first matching wrapper regardless of visibility, returns null, and the keyboard handler skips pane navigation or rearrangement.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: first-copy identity check
- confidence: sure

## Directional navigation can use the layout of a different visible copy
- where: src/react/focus/geometry-records.ts:103 (select)
- scenario: Draw the same two panes in two flow views under one FocusProvider. Lay them out side by side in the first view and vertically in the newer view, and focus the first wrapper in the first view. The first wrapper accepts ArrowRight, but both geometry records pass the same scope check and the preferred newer view supplies the rectangles. With ordinary geometric navigation there is no rightward candidate, even though the focused view draws the other pane directly to the right.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/useGeometrySource.ts
- size: design
- cause: geometry selection ignores the keyboard origin
- confidence: sure

## A raise option makes ordinary reorders look current before the new frame draws
- where: src/react/focus/drawn-frame.ts:180 (describesChild)
- scenario: A two-pane strip configures raise: 'click'. The host calls setChildOrder to swap the two panes. A navigation or announcement reader can see the committed order before React has published the new geometry. Both panes preserve their own inputs, so the configured raise mode marks their pre-swap rectangles current even though the explicit reorder inverted both positions. The exception should apply only to order changes whose positions were preserved.
- evidence: read
- severity: medium
- size: design
- cause: raise configuration treated as proof of a position-preserving raise
- confidence: sure

## A pane revealed at a middle animation keyframe misses pending focus until the next effect event
- where: src/react/focus/css-visibility-events.ts:13 (CSS_VISIBILITY_EVENTS)
- scenario: An already-mounted pane keeps its dimensions while a CSS keyframe animation sets visibility from hidden to visible halfway through. Request model focus while the pane is hidden. The animation start is observed while the wrapper is still hidden, and the reveal changes neither DOM attributes nor the ResizeObserver box. The pending request only gets retried at the end or next iteration absent unrelated activity, leaving the visible pane without its requested caret during the visible portion.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts, src/react/stylesheet-watch.ts
- size: design
- cause: effect events sampled only at boundaries
- confidence: sure

## An external shadow dialog stops constraining the roving stop after its editor blurs
- where: src/react/focus/domFocusAdapter.ts:230 (nativeModalFor)
- scenario: A page opens a modal dialog in an open-shadow component beside the FocusProvider. While an editor in the dialog has focus, its composed ancestry identifies the modal and the provider removes the background pane's tab stop. After the app blurs the editor without closing the dialog, a style or store update recomputes the stop. The active element is now outside the dialog, and the candidate search does not enter that sibling component's shadow root. The still-open modal is dropped and the provider gives a background pane the roving tab stop while the browser still blocks interaction there.
- evidence: read
- severity: low
- size: function
- cause: remembered modal omitted from candidate collection
- confidence: sure

## A synchronous focus redirect back to the requested wrapper is suppressed a second time
- where: src/react/focus/FocusProvider.tsx:254 (focusFrom)
- scenario: The store requests pane A. A's one-shot onFocus hands the caret to a control in pane B, whose onFocus immediately hands it back to A, for example when the control refuses entry. The B event selects B in the model. A's second focusin is still inside the original focus() call, so applyingTarget still equals A and the handler suppresses it again. The final caret is in A but model focus is B, and the next publication can pull the caret back to B.
- evidence: read
- severity: low
- size: line
- cause: direct presentation target is never consumed
- confidence: sure

## Files read

src/react/focus/FocusBindingContext.ts
src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/focus-style-watch.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/geometry-records.ts
src/react/focus/geometry-watch.ts
src/react/focus/pane-scopes.ts
src/react/focus/pane-tree.ts

<!-- done: 6 findings, files read: 13 -->
