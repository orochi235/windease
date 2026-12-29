## Delayed CSS effects can leave the roving tab stop on a hidden pane for the entire effect
- where: src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)
- scenario: Focused pane A has a class applied with a delayed animation that switches visibility to hidden on its first keyframe and runs for several seconds before restoring visibility. The class mutation runs the visibility check before the delay expires. The animation starts with no mutation or box resize, and the event list only wakes the check on end or cancellation. Visible pane B stays at tabindex -1 while A's only tab stop is hidden.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: observes effect completion but misses effect start and intermediate visibility changes
- confidence: likely

## A detached boxless focus root can miss reattachment into a shadow tree
- where: src/react/focus/ancestry-watch.ts:30 (watchArrival)
- scenario: Move a mounted focus root between two connected shadow hosts in separate tasks, first removing it and later inserting it in the second shadow root while all its panes are display:none. The old tree and document mutation observations cannot see the insertion into the other shadow root. The focus root is display:contents and hidden panes keep their zero size, so the arrival observer has no resize to report. The provider keeps observing its previous home after insertion instead of following the new one.
- evidence: read
- severity: low
- fix:
- size: design
- cause: arrival into a shadow tree relies on an observed box changing size
- confidence: likely

## A pane can remain marked unplaced after a sibling frees its grid cell
- where: src/react/focus/drawn-frame.ts:62 (describesChild)
- scenario: In a capped grid, group B already contains a child but is unplaced because it claims the same cell as earlier sibling A. In one transaction, hide A and move a focused pane from another root into B. Hiding A leaves the outer grid's childOrder intact, and B stays filled. The current layout places B, but describesChild still vouches for B's old unplaced measurement. Before the grid redraws, the move announcer's shownBranch rejects B and suppresses the relocation announcement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame validation omits sibling lifecycle and placement inputs
- confidence: sure

## F6 can advance from the model selection instead of the pane containing the editor
- where: src/react/focus/FocusProvider.tsx:529 (onKeyDown)
- scenario: Focus an input inside A in a row A, B, C. A host keyboard shortcut calls store.focusNode(B) while the DOM caret is still in A, such as during a configured focus publication delay. F6 from the input uses truth.focusedId B because the input has no data-node attribute, and selects C. The same F6 on A's wrapper would advance from A to B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: content key events bypass composed focus ownership
- confidence: sure

## F6 can select an unreachable background pane from a modal in a closed shadow widget
- where: src/react/focus/domFocusAdapter.ts:196 (visibleFocusWrapper)
- scenario: Put a closed-shadow custom element inside pane A as documented, and let the widget open a native modal dialog with an autofocus input. The document reports the widget host as active and hides the dialog from the modal lookup. The composed F6 event reaches the provider, which accepts ordinary pane B as a visible destination and sets model focus to B. The browser refuses the corresponding DOM focus because B is in the inert background.
- evidence: read
- severity: low
- fix:
- size: design
- cause: modal detection relies on descending through open shadow roots from activeElement
- confidence: likely

## A CSS-only control outside the focus root can strand its tab stop on a hidden pane
- where: src/react/focus/FocusProvider.tsx:304 (onDocumentFocus)
- scenario: Put a checkbox just before the layout and use a rule such as `#hide-a:checked ~ .layout [data-node="a"] { visibility: hidden }`. A is selected, with B visible at tabindex -1. The user tabs to the checkbox and presses Space. The checked property changes without an attribute mutation, CSS animation, or resize. The provider's document listeners only record focus leaving, so the next Tab skips the pane wrappers instead of entering B.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: visibility refresh misses CSS state changes driven by controls outside the focus root
- confidence: sure

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 6 findings, files read: 8 -->
