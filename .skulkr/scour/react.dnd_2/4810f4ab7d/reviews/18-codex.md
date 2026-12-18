## A target with its own content-visibility:hidden can still receive drops
- where: src/react/dnd/useDropTarget.ts:70 (useDropRegistration)
- scenario: During a drag, apply content-visibility:hidden to a fixed-size target shell. The observer recognizes that its contents stopped painting and refreshes the hover, but registration takes the eligibility path that skips computed styles. The controller rejects content-visibility:hidden on ancestors and misses the property on the target itself. The shell retains its bounds and still accepts a drop.
- evidence: read
- severity: medium
- size: function
- cause: registration omits the target's computed paint eligibility
- confidence: sure

## A grid's insertion hit test cannot distinguish siblings in the same row
- where: src/react/dnd/useDropIntentTarget.ts:729 (useDropIntentTarget)
- scenario: Render a two-column grid with the default index-based drop behavior and A and B in its first row. Drag in a third child and point between A and B. Both panes have the same y midpoint, so the resolver can return a seam before both or after both, but cannot return the index between them.
- evidence: read
- severity: medium
- size: function
- cause: placed grids use a one-dimensional vertical midpoint scan
- confidence: sure

## A nested split can draw and relayout despite the initiating container's disabled preview
- where: src/react/dnd/useDropPreview.ts:93 (useDropPreview)
- scenario: Set splitPreview="none" on a container whose dropIntent resolves a split onto a child inside a nested container, and leave the nested container at its default preview mode. The initiating container suppresses its own preview, but the nested container still runs the trial and draws the shade over the consumer's own overlay.
- evidence: read
- severity: medium
- size: design
- cause: each destination host chooses its own mode for the same split
- confidence: sure

## Slotted contents of a boxless reorder grip do not claim touch drags
- where: src/react/dnd/useReorderSources.ts:147 (bindGripDisplay)
- scenario: Use reorder: 'handle' and mark a display:contents element in a web component's shadow tree as the handle. Put a slot inside that handle and give the component a slotted span or div for its grip text. Mouse drags can follow the slot's composed event path, but touch-action is applied to the boxless handle and to children found by DOM traversal. That traversal follows the slot's fallback children and misses the rendered assigned element, so a touch swipe scrolls and cancels the drag.
- evidence: read
- severity: low
- size: function
- cause: grip preparation traverses DOM children instead of rendered slot assignments
- confidence: sure

## Tabs from other flowed pages appear in the current stack's tab strip
- where: src/react/dnd/useStack.ts:65 (useStack)
- scenario: Put two visible panes in pageStrategy(stackStrategy) with mode: 'flowed'. The inner stack withholds its inactive child, so the pager puts each pane on its own page. On the first page useStack returns both tabs even though only the first is on display. Activating the second writes activeId without changing the page, so the visible body stays on the first pane. Assigned pages filter the same tab list to the current page.
- evidence: read
- severity: medium
- size: function
- cause: tab membership ignores the flowed page reported by layout
- confidence: sure

## A whole-pane reorder wrapper with display:contents cannot start a touch drag
- where: src/react/dnd/useReorderSources.ts:400 (useReorderSources)
- scenario: In a flow Zone with reorder: true, set a child Panel's style to display:contents so its content can participate directly in the parent's CSS layout. A mouse press on its content bubbles to the reorder wrapper and starts a drag. A swipe on the same content in a scrollable page scrolls instead, because the touch-action:none declaration is on a boxless wrapper and the whole-pane reorder path never binds the descendant touch styles used by explicit grips.
- evidence: read
- severity: low
- size: function
- cause: the whole-pane touch claim assumes the wrapper generates a box
- confidence: sure

## The documented custom drop resolver loses the active row in a wrapping flex container
- where: src/react/dnd/useDropIntentTarget.ts:777 (useDropIntentTarget)
- scenario: Use the README's dropIntent example to tune the bands on a wrapping flex target with two cards per row. Point in the second row's column gap, before the midpoint of its second card. The default resolver scopes its midpoint scan to that row. The example instead scans the supplied rects from the first row and returns the seam between the first row's cards.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: custom callbacks receive all rects without the active track used by the default resolver
- confidence: sure

## A stack model outside layout scope can disagree with a custom stack strategy
- where: src/react/dnd/useStack.ts:92 (useStack)
- scenario: Register a strategy with arranges: 'stack' whose layout and shownChildren select the last visible child when no activeId is set. With [A, B], the body shows B and useStack inside the layout reports B. A tab strip rendering the same model outside that layout reports A because the fallback calls the built-in stack's selection instead of the registered strategy's.
- evidence: read
- severity: medium
- size: function
- cause: fallback selection hardcodes the built-in stack strategy
- confidence: sure

## A stack cedes the drop through a floating pane that covers its body
- where: src/react/dnd/useDropIntentTarget.ts:587 (useDropIntentTarget, cedes)
- scenario: Put a floatingStrategy(stackStrategy) container inside a split-enabled strip. Float a pane without its own drop target over the tiled tab body near a split edge of the stack. The stack hands the drop to the strip because the tiled body's rectangle contains the point, even though the floating pane paints above it. Over the visible floating pane the stack should keep the drop just as it does when the pane sits outside the tiled body.
- evidence: read
- severity: medium
- size: function
- cause: handoff checks any tiled member under the pointer without checking the topmost pane
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 5 -->
