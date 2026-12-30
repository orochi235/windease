## Named CSS grid areas lose insertion seams on tracks outside the painted box
- where: src/react/dnd/useDropIntentTarget.ts:656 (gridArea)
- scenario: A flow Zone has two 100px grid rows and columns, with grid-template-areas "hero top" "hero bottom". The hero pane uses grid-area: hero and align-self: start with a 30px height. Drag an incoming pane into the empty lower half of the hero area, left of the bottom pane. The hero's computed named lines are treated as unresolved, so only its painted first row gets a hero seam. The hook inserts before bottom instead of before hero on the second row of its declared area.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: named grid areas fall back to painted rectangle coverage
- confidence: sure

## Negative CSS grid lines are counted from implicit tracks in browsers without CSS Typed OM
- where: src/react/dnd/useDropIntentTarget.ts:791 (cssGridTracks)
- scenario: In a browser without computedStyleMap, put grid-template-rows: 100px 100px in a stylesheet rather than an inline style. A pane spanning both explicit rows uses grid-row: -3 / -1 and aligns at the start with height 30px. Another pane in row 3 creates a third used track. The hook counts three explicit tracks and assigns the spanning pane to rows 2 and 3. A pointer on the right half of its first-row box can resolve before the spanning pane via the empty-track fallback, instead of after it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: used track count substitutes for explicit track count
- confidence: sure

## Wrapped inline content creates stack and split targets in empty space
- where: src/react/dnd/useDropIntentTarget.ts:1388 (useDropIntentTarget)
- scenario: A flow Zone allows stacking and a display: contents pane renders an inline label that wraps. Its only text node, or its only inline span, has separate line boxes. Hover over the blank area to the right of a short middle line, inside the union of the line boxes. The front-pane test sees the union as a hit and can ask to stack onto the pane. That gap should offer an insertion seam.
- evidence: read
- severity: low
- fix: src/element-frame.ts
- size: function
- cause: one bounding rectangle stands in for multiple rendered fragments
- confidence: sure

## A sibling's inline style can leave a reorder grip with stale touch styling
- where: src/react/dnd/useReorderSources.ts:273 (gripDisplayWatch)
- scenario: A reorder handle starts as display: block. A selector such as .settings[style*="display: none"] + [data-windease-handle] switches it to inline when a sibling settings panel is hidden through a React style prop. The only mutation is the sibling's style, which is filtered out because the sibling is outside the watched grip and ancestor set. The handle stays inline without the inline-block marker needed to claim a touch, until some unrelated observed change refreshes it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: style mutation filtering omits sibling selector dependencies
- confidence: sure

## A flow Zone switches inline insertion to the block axis when one pane remains
- where: src/react/dnd/useDropIntentTarget.ts:287 (flowAxis)
- scenario: A flow Zone has no axis override and uses ordinary CSS inline flow with inline-block Panel shells. With two panes on the same line the hook infers a horizontal seam from their boxes. Close one pane, then drag a new pane over the left and right halves of the remaining pane at the same height. Both positions now choose the same index because the resolver uses y, even though a second pane will enter the same inline row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-pane fallback ignores the pane's inline formatting role
- confidence: sure

## A pane with an explicitly visible child disappears from hit-testing when its own visibility is hidden
- where: src/react/dnd/useDropIntentTarget.ts:469 (drawnNodes)
- scenario: In a flow Zone with stackOnDrop, a Pane shell uses visibility: hidden to hide its own decoration, and its full-size content uses visibility: visible. A browser paints and hit-tests the content. The hook discards the whole pane because the shell is box-generating and hidden, so dropping on the visible center offers insertion instead of stacking. A boxless shell with the same visibility override already follows its visible children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: regular pane visibility is read only from its own box
- confidence: sure

## A collapse policy can make an external stack strip select a different tab from its body during a drag
- where: src/react/dnd/useStack.ts:116 (useStack)
- scenario: A stack sets activeId to A and zoom to B, an empty container. Give the store a collapse policy that returns { extent: 0 } for B at rest and null while a drag B accepts is live. Start that drag without hovering the stack. The mounted body receives the collapse drag, leaves B open and lays it out zoomed. An external useStack strip projects its own row with drag set to undefined, so it keeps B collapsed and reports A as selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: external layout projection drops the host's collapse drag input
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 7 findings, files read: 6 -->
