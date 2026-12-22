## A revealed inline reorder handle can still leave touch dragging disabled
- where: src/react/dnd/useReorderSources.ts:183 (bindGripDisplay)
- scenario: In a fixed-size reorder: 'handle' row, mount a marked span with the HTML hidden attribute and then show it by setting hidden to false. The initial computed display is none, so the span is never upgraded to an inline-block. Neither observer watches hidden, and the fixed-size ancestors need not resize. Mouse dragging works after reveal, but the span remains a non-replaced inline box on which CSS touch-action has no effect, so the browser can scroll and cancel a touch drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: line
- cause: hidden omitted from display observer
- confidence: sure

## A placed grid ignores the sticky pane when resolving an insertion seam
- where: src/react/dnd/useDropIntentTarget.ts:939 (useDropIntentTarget)
- scenario: Give a grid cell in a later row sticky: 'y', then scroll until that cell sits over an ordinary row whose items precede it in childOrder. With insertion drops, the hook finds the covering sticky cell, but the placed-grid flow resolver takes precedence and picks the first matching track, which can supply a seam among the covered ordinary cells. Resolve the seam relative to the cell the user can see.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: grid track resolver bypasses sticky insertion target
- confidence: sure

## A nested split can relayout under an element-only preview
- where: src/react/dnd/useDropPreview.ts:95 (useDropPreview)
- scenario: Set splitPreview="element" on an outer Container and let its dropIntent return a split onto a grandchild in a nested Container with the default preview mode. The nested hook classifies itself as the split target and uses its own layout mode, shrinking the grandchild and placing the dragged pane in the remaining space. The outer target's element mode promises a shade over the pane while its layout stays put.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/dropIntent.ts
- size: design
- cause: split intent carries suppression but omits element mode
- confidence: sure

## A stationary hover can stay accepted after a sibling pushes the target away
- where: src/react/dnd/useDropTarget.ts:110 (useDropRegistration)
- scenario: Hover a fixed-size target in a flex row, then insert a spacer before it without replacing the target or moving the pointer. The observer receives the parent's childList record, but the target's ancestry, connectivity and paint eligibility are unchanged, so it never requests a new hit test. The old hover and preview can persist while the target is elsewhere, until another pointer sample.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: sibling mutations omitted from geometry invalidation
- confidence: sure

## An external tab strip keeps its active tab when a resize leaves no room for the body
- where: src/react/dnd/useStack.ts:75 (useStack)
- scenario: Render a sibling tab strip with useStack for a measured Container using stackStrategy and a 28px header. Shrink the container from 100px tall to 28px via CSS. The host viewport changes without a store write. The strip keeps its old activeId even though the strategy's shownChildren now returns an empty list for the zero-height body, which is what the hook would report on a fresh render.
- evidence: read
- severity: low
- fix: src/react/dnd/useStack.ts, src/focus/strategy-visibility.ts
- size: design
- cause: host layout inputs read without subscription
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
