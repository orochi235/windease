## A spanning CSS grid pane loses its split and stack bands in an otherwise empty track
- where: src/react/dnd/useDropIntentTarget.ts:416 (flowDropIntent)
- scenario: A flow grid has two 100px columns and two 100px rows. Pane A spans both rows in the first column and pane B occupies the second column of the first row. Drag another pane to (50, 185) relative to the grid with split enabled. The lower row has no entries because A was assigned only to the row where its box starts. The resolver returns an end insertion before checking the lower split band of A, even though the pointer is inside its drawn box.
- evidence: read
- severity: medium
- size: function
- cause: empty track returns before testing restructuring intents against spanning panes
- confidence: sure

## Built-in intent option changes leave an old hover under a stationary pointer
- where: src/react/dnd/useDropIntentTarget.ts:709 (useDropIntentTarget)
- scenario: Hover the center of an eligible pane, then toggle the target's stackOnDrop from false to true while keeping the pointer still. The committed resolver reads true on the next sample, but the registration retains all the same identities, so no sample is scheduled and the hover continues to show an insert until another drag event. A splitOnDrop toggle in the same situation refreshes the hover immediately.
- evidence: read
- severity: medium
- size: function
- cause: stable resolver bypasses registration invalidation for changed intent settings
- confidence: sure

## A stack wrapped by another strategy reports the wrong active tab outside its layout scope
- where: src/react/dnd/useStack.ts:76 (useStack)
- scenario: Render an external tab strip for a floatingStrategy(stackStrategy) container with visible tabs A and B and config inner.activeId set to B. Its body shows B, but useStack reports A because its fallback calls stackStrategy with the outer config. Calling activate(B) also writes the inner key and leaves the external strip reporting A.
- evidence: read
- severity: medium
- size: function
- cause: fallback queries the bare stack with wrapper options
- confidence: sure

## Overflowing centered CSS grid rows use the wrong drop track boundaries
- where: src/react/dnd/useDropIntentTarget.ts:299 (cssGridTracks)
- scenario: A 150px-tall flow grid has two 100px rows, two columns, align-content: center, and 40px cards centered in their cells. The row boundary is at y=75 relative to the grid, and the cards' tops at y=5 and y=105 still satisfy the guessed track assignments. A pointer at y=80 is in the second row, but the resolver chooses a seam in the first because it clamps the alignment's negative free space to zero and puts the boundary at y=100.
- evidence: read
- severity: medium
- size: function
- cause: track reconstruction discards negative alignment free space
- confidence: sure

## A stationary hover remains accepted when the target becomes inert
- where: src/react/dnd/useDropTarget.ts:72 (useDropRegistration)
- scenario: A live React drop target is hovered and then a modal makes its ancestor inert while the pointer stays still. The bounds callback would return null on the next sample, but the target element and registration options are unchanged and the registration never requests one. The old accepted hover and preview persist while the target is inert, until pointer movement or a release resamples it.
- evidence: read
- severity: medium
- size: function
- cause: registration invalidates on element replacement but ignores changes to effective inertness
- confidence: sure

## A text field inside an open shadow root starts a pane reorder
- where: src/react/dnd/useReorderSources.ts:231 (useReorderSources)
- scenario: Put a web component containing an input in its open shadow root inside a pane with reorder: true. Press the input and drag to select text. The pointer event reaches the reorder wrapper with the shadow host as its retargeted target, so the editable check misses the input and the pane starts dragging. The delayed canBegin check repeats the same host-based decision.
- evidence: read
- severity: medium
- size: function
- cause: grip eligibility uses the retargeted event target instead of the composed path
- confidence: sure

## A floating child can be reported as the selected stack tab
- where: src/react/dnd/useStack.ts:70 (useStack)
- scenario: A floatingStrategy(stackStrategy) container has a floating pane first in childOrder and a tiled tab second. Both receive placements. An overlay calling useStack for this container reports the floating pane as active because it is the first placed child, although the inner stack is showing the tiled tab. Activating the tiled tab keeps both placements and leaves the reported activeId on the floating pane.
- evidence: read
- severity: medium
- size: function
- cause: selection treats every placement from a wrapper as a stack body
- confidence: sure

## A handle-mode reorder source blocks scrolling inside an exempt nested DragHandle
- where: src/react/dnd/useReorderSources.ts:95 (bindHandlePolicy)
- scenario: Inside a pane using reorder: 'handle', render a DragHandle with touchScroll={true} and a span marked data-windease-handle inside it. The reorder press handler exempts the span because it is inside a DragHandle, and the DragHandle leaves touches to the page. The reorder binder nevertheless claims the span, applies touch-action: none and changes its inline display. A swipe starting on that span neither scrolls the page nor drags the pane.
- evidence: read
- severity: medium
- size: function
- cause: touch policy marks handles without applying the nested DragHandle exemption
- confidence: sure

## A locked whole-pane reorder source keeps suppressing text selection in hold mode
- where: src/react/dnd/useReorderSources.ts:290 (useReorderSources)
- scenario: Set reorder: true and touchScroll: 'hold' on a container whose pane displays selectable text. Lock the pane's move axis. Presses no longer start a hold and the touch guard ref is removed, but the wrapper retains both attributes that trigger the stylesheet's user-select: none and touch-callout suppression. Text in the locked pane still cannot be selected through normal browser interaction.
- evidence: read
- severity: low
- size: line
- cause: hold styling marker remains active after gesture eligibility is removed
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 5 -->
