## Stack and split bands disappear over a CSS grid item that spans into an empty track
- where: src/react/dnd/useDropIntentTarget.ts:412 (flowDropIntent)
- scenario: In a flow Zone with stacking enabled, let a card span both rows of a two-column CSS grid and put the other card in the first row. Hover the center region of the spanning card in the second row. The measured grid assigns the card only to the row where it starts, so the second row has no entries and the resolver returns an insertion before testing the card under the pointer. The same early return loses a split band when splitting is enabled.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: empty-track insertion precedes the full-grid pane hit test
- confidence: sure

## Ordinary drop-option changes leave a stationary hover advertising its previous intent
- where: src/react/dnd/useDropIntentTarget.ts:707 (useDropIntentTarget)
- scenario: Hover the center of a pane with the target's stackOnDrop enabled and turn stackOnDrop off through a React prop while the pointer stays still. The resolver reads the new value when called, but the registration's options identity and all the values compared by useDropRegistration stay equal. That change schedules no resample, so the preview still reports a stack until a new sample while a fresh resolution yields an insertion. Enabling stackOnDrop during a stationary insert has the inverse problem.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: committed resolver inputs are missing from registration invalidation
- confidence: sure

## Reorder starts from text fields inside an open shadow root
- where: src/react/dnd/useReorderSources.ts:44 (isEditable)
- scenario: In a reorder: true pane, render a web component with an open shadow root containing a textarea. Start dragging to select text in it. The pane's pointer handler sees the retargeted custom-element host as e.target, and closest() on that host cannot see the textarea even though the native event's composed path exposes it. The movement starts dragging the pane and clears selection, despite the documented text-field exemption.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: grip validation examines the retargeted element only
- confidence: sure

## A locked whole-pane hold source still disables ordinary text selection
- where: src/react/dnd/useReorderSources.ts:290 (useReorderSources)
- scenario: Put a move-locked pane containing selectable text in a container with reorder: true and touchScroll: 'hold'. The pointer handler refuses the drag and the ref correctly skips the hold guard, yet the wrapper still gets both attributes that trigger user-select: none and the callout override in the shipped CSS. Locking the parent's dragOut has the same effect. A pane that cannot start a hold drag should leave ordinary selection available.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hold CSS marker bypasses the drag-permission check
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 4 findings, files read: 5 -->
