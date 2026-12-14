## The React gesture state stays stale when a custom comparator matches successive targets
- where: src/react/useGesture.ts:49 (useGesture)
- scenario: A consumer compares targets by id and describes their current position. Offer {id: 'pane', x: 20} and then {id: 'pane', x: 40} in separate pointer events. Gesture.state() and release see x=40, but the hook's armed value and message still show x=20 until another notification. The hook promises the gesture's current state while the comparator should suppress re-arming callbacks.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: snapshot replacement suppresses the subscription notification along with the arm-change notification
- confidence: sure

## Presets hit React's update-depth limit while a throttled store is waiting to publish
- where: src/react/useNodeBinding.ts:182 (useNodeBinding)
- scenario: Mount a Zone or Panel in a Store with the documented notifyMs throttle. In each layout effect getNodeTruth returns the registered node and getNode still returns undefined until the notify window expires. The hook interprets the difference as a new change on every commit and synchronously rerenders until React throws, before the publication timer can run.
- evidence: read
- severity: high
- fix: src/react/useNodeBinding.ts
- size: line
- cause: comparing a published snapshot to a truth snapshot
- confidence: sure

## A nested reorder grip inherits hold-mode selection suppression from the outer source
- where: src/react/styles.css:143 (hold-mode handle rule)
- scenario: Put a reorder-handle container inside a reorder-handle pane whose parent uses touchScroll: 'hold'. Give the inner source touchScroll: true and mark part of its text as a grip. The outer descendant selector still disables selection and the touch callout on the inner grip, even though the inner source leaves those interactions to the browser.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: line
- cause: the hold-mode handle selector crosses nested reorder source boundaries
- confidence: sure

## A zoomed workspace root can retain its stylesheet minimum dimensions
- where: src/react/styles.css:181 (zoomed workspace root rule)
- scenario: Give a workspace sidebar a class with min-width: 280px, then zoom it after the workspace narrows to 240px. The absolute root's width is auto and its insets are zero, but the existing minimum keeps it at least 280px wide and it spills beyond the workspace instead of filling its box. Inline minima are already stripped by WorkspaceRoot, so moving the same sizing declaration to a class changes the result.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: line
- cause: zoom resets maximum dimensions but leaves minimum dimensions in effect
- confidence: sure

## Replacing a JSX zone can permanently drop separately mounted panels that still target its id
- where: src/react/useNodeBinding.ts:159 (useNodeBinding)
- scenario: Render a keyed Zone and a sibling Panel with an explicit parentId naming that Zone. Change the Zone's React key while keeping its node id and the sibling Panel mounted. The old Zone unregisters and cascades through the Panel; the new Zone registers, but the Panel's insertion effect does not rerun because its id and store are unchanged. Its layout effect also returns because its owned record is missing. The still-declared Panel never reappears.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: a surviving JSX child has no recovery path after parent replacement removes its store record
- confidence: sure

## Zoomed negative overflow stays outside the reachable scroll area
- where: src/react/useContainerLayout.ts:409 (scrollExtentStyle)
- scenario: Use a scroll wrapper around a desktop Container with view scale 2 and a window 100 layout pixels past its left edge. The overflow allowance adds a 100px CSS margin outside the transform, but the transform draws the window 200px left of the box origin. Even at scrollLeft 0 the first 100px is outside the scrollable area. The same happens above the top edge.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: a layout-pixel overflow allowance is applied as an unscaled outer margin
- confidence: sure

## An abandoned render can change a committed pane's sibling order
- where: src/react/useNodeBinding.ts:162 (useNodeBinding)
- scenario: A pane's mounted preset has order 1. A transition renders it with order 3 and then suspends in its content. An urgent update abandons that render and commits the parent with the memoized pane still at order 1. The render-time report has already overwritten the child registry's persistent entry with order 3. The parent resets its observed order but still reads that persistent entry and can reorder the committed pane without order 3 ever committing.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: speculative render reports mutate the persistent committed child registry
- confidence: likely

## Element bindings miss ref replacements committed elsewhere in the React tree
- where: src/react/useContainerLayout.ts:103 (useElementBinding)
- scenario: Pass a shared viewport ref to useContainerLayout or a shared scrollRef to Container. The component rendering the referenced element swaps it for a new keyed element in response to its own state, without rerendering the hook owner. The effect does not run, leaving the resize observer or scroll listener attached to the detached element. Resizing or scrolling the replacement then leaves the layout's viewport or scroll offset stale.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: an object ref's target can change without a commit in the component whose effect reads it
- confidence: sure

## Files read
src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
