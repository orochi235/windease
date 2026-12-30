## Removing an inner grip can clear touch styling owned by an outer grip
- where: src/react/dnd/useReorderSources.ts:305 (bindGripDisplay)
- scenario: In reorder handle mode, mark both an outer and inner display-contents element as handles. Give the inner handle a display-contents intermediary around an inline leaf, so both bindings mark that same leaf. Remove only the inner handle attribute while the outer handle and leaf stay mounted. Both display bindings receive the change before the handle-policy observer, which starts observing after binding its grips. The inner binding's teardown then removes the leaf's shared marks. Since the display watcher ignores mutations to its own marks, the outer handle can remain without touch-action on that leaf until another style input changes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shared grip marks have no ownership count
- confidence: sure

## A lone inline pane becomes vertically ordered when it uses display contents
- where: src/react/dnd/useDropIntentTarget.ts:1558 (useDropIntentTarget)
- scenario: In an ordinary horizontal-writing flow zone, draw its single visible child as a display-contents pane with an inline span. Drop an arriving pane in the left half of that span, at or below its vertical midpoint. The inline fallback reads the boxless wrapper's display value, selects the vertical axis, and inserts after the pane. The same span in an inline wrapper gives a horizontal seam and inserts before it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lone inline test reads the boxless shell
- confidence: sure

## A mixed-unit CSS gap loses the seams in stretched flex lines
- where: src/react/dnd/useDropIntentTarget.ts:372 (gapPixels)
- scenario: Use a 300 by 300 wrapping row flex zone with two full-width, fixed-height 50px panes, default stretch alignment, and `row-gap: calc(10% + 4px)`. Each line is 133px tall, so dropping at (25, 75) should choose the seam before the first pane, within its line. The gap parser rejects the computed mixed-unit expression. Without the stretched track reconstruction, (25, 75) is beyond the first pane's measured box and chooses the seam before the second pane instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gap parsing omits mixed length percentages
- confidence: sure

## Defining a hidden custom child can leave a text grip boxed
- where: src/react/dnd/useReorderSources.ts:150 (hasOnlyGripText)
- scenario: A display-contents grip contains drag text and a custom element hidden by `:not(:defined)`. The initial text-only check boxes the grip and skips addContent, so the display binding never signs up for the child's upgrade. If defining the child simply makes the CSS selector stop matching, no observed DOM mutation or container resize is required. The grip keeps its inline-block and groups the text and child into one layout item even though the mixed-content branch should now leave them separate. The handle-policy walk can know about the upgrade, but it keeps its existing display binding when the grip's root is unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text-only detection skips custom-element subscriptions
- confidence: sure

## A boxless grid pane contributes insertion seams in rows it does not occupy
- where: src/react/dnd/useDropIntentTarget.ts:1590 (useDropIntentTarget)
- scenario: In a three-row, three-column CSS grid, put pane A's two display-contents children in column 1 of rows 1 and 3, and pane B in column 3 of row 2. Drop an arrival to the left of B in row 2. The pane A bounding union crosses row 2, so the grid track resolver includes A and can choose the seam before A when the pointer is left of the union's midpoint. Only B occupies that row, so the insertion seam should be before B.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: grid track membership uses the union of separate painted boxes
- confidence: sure

## Changing an enabled default can change keyboard policy precedence alone
- where: src/react/dnd/useDropIntentTarget.ts:1870 (useDropIntentTarget)
- scenario: Mount two enabled target views of the same container with opposing accept policies. With both views available and the pointer over the later registered one, its policy governs both that drop and a keyboard move. Rerender the earlier view with enabled explicitly true where it was omitted before. Its drag registration stays in place because its boolean enabled value is unchanged, but the keyboard effect unregisters and appends the earlier view's policy. A keyboard move now receives the opposite answer even though neither view's effective settings changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard registration depends on raw enablement
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 6 findings, files read: 6 -->
