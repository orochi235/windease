## Element previews disappear for splits aimed at a nested pane
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: Set a nested stack and its enclosing container to element preview. Use the supported stack-body handoff to resolve a split from the enclosing target onto a child of the stack. The enclosing container has no placement for that grandchild, and the nested stack returns NOTHING because element mode intentionally produces no layout outcome. The accepted split should shade the nested pane.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: line
- cause: nested shade gated on a layout trial
- confidence: sure

## A stationary drag misses a target when its inert attribute is removed
- where: src/react/dnd/useDropTarget.ts:79 (useDropRegistration)
- scenario: Hover a nested target, set it inert from a dialog or interaction guard, then remove inert while the cursor stays over it. Once the enclosing target takes over, the nested target disconnects its observer. Removing inert cannot resample the drag, leaving the enclosing target's offer in place until the next sample.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: observation stops when the target loses hover
- confidence: sure

## Attribute-only visibility changes leave stationary hover stale
- where: src/react/dnd/useDropTarget.ts:103 (useDropRegistration)
- scenario: While a nested target is hovered, set its hidden attribute or apply display:none through a class, without a React commit in the hook owner. The controller would refuse the target on a fresh sample, but the observer only watches inert and child removal, so the stationary offer and preview stay on the concealed target.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: the observer misses CSS visibility changes
- confidence: sure

## The leading edge of a grid item spanning an empty row appends the drop
- where: src/react/dnd/useDropIntentTarget.ts:425 (flowDropIntent)
- scenario: Use the two-row CSS grid in useDropIntentTarget.test.tsx where HEADER spans both rows and BODY occupies the right cell of the first row. With stacking and splitting enabled, drop at x=15, y=130 inside HEADER's leading band. The whole-grid resolver returns insertion index 0, but its insert result is discarded. The second row has no assigned entries, so the drop appends after BODY instead of inserting before HEADER.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: insert bands on spanning panes are discarded
- confidence: sure

## A wrapped stack cedes drops over its floating panes
- where: src/react/dnd/useDropIntentTarget.ts:516 (useDropIntentTarget cedes)
- scenario: Nest a container using floatingStrategy(stackStrategy) in a splitting container. Hover a floating pane that overlaps the tab band or lies outside the tiled stack body. The stack handoff sees a direct child rectangle under the cursor and lets the enclosing splitter claim it. The documented handoff is over the shown tab body, and the nested target should keep the offer over the floating pane.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: body hit test includes floating children
- confidence: sure

## A marked reorder grip misses presses on its shadow content
- where: src/react/dnd/useReorderSources.ts:56 (ownHandle)
- scenario: Put a custom element with an open shadow root inside a marked reorder handle and press the icon inside that root. pressElement returns the icon and insideGrip reaches the outer wrapper along the composed path. ownHandle then uses closest on the icon, which stops at the shadow root, so the marked handle works on its light-DOM padding but cannot start a drag from the icon.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: grip lookup switches to light-DOM ancestry
- confidence: sure

## Text-only display-contents reorder handles fail to claim touch
- where: src/react/dnd/useReorderSources.ts:105 (bindGripDisplay)
- scenario: Use a marked reorder handle with display:contents whose label is direct text, such as a title span. The span has no box and its text has no child element that can receive the library's touch-action rule. A normal swipe on the title can scroll and send pointercancel even though the same title starts a reorder with a mouse.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts, src/react/styles.css
- size: design
- cause: boxless grip handling requires an element child
- confidence: sure

## Selecting a tab in a paged stack writes to the outer page configuration
- where: src/react/dnd/useStack.ts:109 (useStack activate)
- scenario: Register pageStrategy(stackStrategy), assign two tabs to page 0 and render useStack in the layout scope. The hook reads the inner stack through effectiveStack with the registered strategy argument, and reports the placed tab. Clicking the other tab calls setActiveChild, whose own effectiveStack lookup stops at the pager without that argument. It writes activeId at the outer level, which pageStrategy does not forward as inner stack config, so the displayed tab never switches.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts, src/focus/strategy-visibility.ts, src/store/container.ts
- size: function
- cause: stack model and activation unwrap different strategies
- confidence: sure

## Stationary flow offers retain the seam from the previous CSS order
- where: src/react/dnd/useDropIntentTarget.ts:475 (useDropIntentTarget resolverInputs)
- scenario: In a flow Zone using preserveStoreOrder, hover the leading edge of the first card, then change childOrder from the application so another card becomes first. The preset updates CSS order in place and passes a new flowOrder. The target's registration inputs omit that map, so the controller keeps the old offer until another pointer sample even though the card under the cursor has changed.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: flow order is missing from registration invalidation
- confidence: sure

## Overlapping wrapped flex lines can send a drop to the first row
- where: src/react/dnd/useDropIntentTarget.ts:388 (flowDropIntent)
- scenario: Wrap four 100px-wide cards two to a row and translate the second row upward 20px, so the two rows' 80px-high boxes overlap by 20px. Drop in the lower, nonoverlapping portion of the third card, left of its midpoint. The overlap test joins both lines despite the main axis resetting from the second to the third card. The midpoint scan returns the seam before the first card instead of the third.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: cross-axis overlap overrides the main-axis line break
- confidence: sure

## A tab list outside a paged stack reports the tab from the wrong page
- where: src/react/dnd/useStack.ts:86 (useStack readFallback)
- scenario: Wrap stackStrategy in an assigned pageStrategy. Put A first in childOrder on page 0 and B on page 1, show page 1, and render useStack in a toolbar outside LayoutScope. Its fallback unwraps the pager for the stack options but passes both pages' children to stackStrategy.shownChildren. It marks A selected while page 1 actually displays B.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: fallback selection bypasses the page's child filtering
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 11 findings, files read: 5 -->
