## A hidden duplicate pane disables arrow, Home, End, and Shift-arrow on its visible copy
- where: src/react/focus/domFocusAdapter.ts:339 (focusWrapperId)
- scenario: Render two views of one store under the same FocusProvider, with the earlier copy of a pane hidden and the later copy visible. Model focus chooses the later copy through visibleFocusWrapper. On that wrapper, focusWrapperId compares the target to the first matching wrapper without a visibility filter and returns null, so wrapper-only navigation and rearrangement keys are ignored.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: first-match wrapper identity used for keyboard eligibility
- confidence: sure

## An external shadow-root modal stops constraining focus after its editor blurs
- where: src/react/focus/domFocusAdapter.ts:215 (nativeModalFor)
- scenario: Open a modal dialog inside an open shadow root elsewhere in the document, alongside the FocusProvider, and programmatically blur the dialog's input. While the input has focus the composed ancestor walk finds the dialog. At the next entry refresh after blur, the candidate scan cannot reach that shadow tree and drops the remembered dialog. The provider restores an entry stop behind the modal and can try to present a selection the browser will refuse to focus. The dialog should still constrain presentation and the entry stop while it remains modal.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: fallback modal search omits external shadow roots
- confidence: sure

## A boxless copy can mask the measured rectangle of the same pane
- where: src/react/focus/geometry-records.ts:103 (select)
- scenario: Render the same parent in two visible views in one focus scope. One renders a group with a box, the other renders the group with display: contents and a visible child. Both report the group as drawn, but only the boxed view publishes a rectangle. If the boxless view is preferred, its record wins the tie, so rectOf returns null despite the boxed view still providing usable geometry.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-owner.ts
- size: function
- cause: measured and boxless records share one priority
- confidence: sure

## A pane revealed mid-animation can keep its focus request pending indefinitely
- where: src/react/focus/css-visibility-events.ts:10 (CSS_VISIBILITY_EVENTS)
- scenario: Use a repeating CSS keyframe animation that starts and ends with visibility: hidden and sets visibility: visible in the middle, on a pane that stays the same size. Select the pane while hidden. The visibility watcher checks at animation start and iteration boundaries, when the pane is hidden, and receives no mutation or resize during its visible interval. The pending request does not reach the pane during any visible interval unless another refresh happens.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/visibility-watch.ts
- size: design
- cause: visibility sampled only at CSS effect event boundaries
- confidence: likely

## Tabbing to a nested pane's separator replaces the selected child
- where: src/react/focus/FocusProvider.tsx:293 (onIn)
- scenario: Focus a child of a recursive focusable Panel with a tabbable gutter, then Tab to the gutter. The gutter has no data-node, so focusFrom climbs to the enclosing Panel and selects it. The next F6 or cross-axis arrow starts from the Panel instead of the previous child selection, even though the key handler treats a separator as a control that starts navigation from the existing selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: affordance focus feeds back through the enclosing pane
- confidence: sure

## F6 from a div-based editor moves focus offscreen without scrolling
- where: src/react/focus/FocusProvider.tsx:722 (onKeyDown)
- scenario: Put a contenteditable div inside a pane in a scrollable layout, with the pane that F6 resolves to below the scroll viewport. The div qualifies as an opaque focus host even without a shadow root. The probe focuses the destination with preventScroll, then the adapter sees focus already belongs to that pane and skips its normal focus call. The selection and caret move while the destination stays out of view.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: successful focus probe bypasses scrolling presentation
- confidence: sure

## A raise-enabled strip trusts stale rectangles after an actual reorder
- where: src/react/focus/drawn-frame.ts:181 (describesChild)
- scenario: Enable raise on a placed strip, draw A to the left of B, and swap their order with setChildOrder. After the store publishes the new order and before React redraws, use the published geometry source for directional navigation. describesChild sees the relative order inversion but still returns true solely because raise is enabled. The old rectangles can send Right from A to B even though the new strip order puts B on A's left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raise configuration excuses all sibling order inversions
- confidence: sure

## Removing the second editor in a shadow widget can be mistaken for an explicit blur
- where: src/react/focus/FocusProvider.tsx:299 (onOut)
- scenario: In a pane, use an open-shadow widget with two inputs and no pane wrappers inside its shadow root. Focus the first input, Tab to the second, then remove the second in a browser that dispatches focusout on removal. The intra-widget focus change does not cross the shadow boundary, so lastFocusTarget still names the first input. The retargeted focusout watches the first input, which remains connected and visible, and clears caret ownership as if the app explicitly blurred. The provider loses its chance to restore the caret to the pane.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts, src/react/focus/pane-scopes.ts
- size: design
- cause: removal detection relies on a stale retargeted focus history
- confidence: likely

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

<!-- done: 8 findings, files read: 13 -->
