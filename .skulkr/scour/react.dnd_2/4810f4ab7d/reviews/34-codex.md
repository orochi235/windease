## A scoped stack can show another view's tabs
- where: src/react/dnd/useStack.ts:79 (useStack)
- scenario: Mount two Containers for the same stack, with one filtering to tab A and the other filtering to tab B. Render a tab strip with useStack in the first Container's overlay. The placement data comes from the first Container, but focusLayoutInputs and effectiveStack use the latest attached host's filter. Once the second host is attached and the first overlay rerenders, it lists B and can report no active tab while its own layout shows A. Each scoped strip should describe the view that rendered it.
- evidence: read
- severity: medium
- size: function
- cause: scoped layout combined with the latest host's membership
- confidence: sure

## Live grip styles stay stale when a checkbox changes the grip's display
- where: src/react/dnd/useReorderSources.ts:264 (bindGripDisplay)
- scenario: Style a marked span as block, with an adjacent checkbox's :checked selector switching it to inline. Toggle the checkbox through the browser. The checked property does not mutate an attribute, and the watcher covers only the grip and its ancestors, so the grip never gets the inline-block mark. Its touch-action stops applying when it becomes an ordinary inline, and the next touch swipe scrolls or cancels instead of starting a reorder.
- evidence: read
- severity: low
- size: function
- cause: CSS state changes can bypass display invalidation
- confidence: likely

## Removed custom elements leave upgrade lookups retained indefinitely
- where: src/react/dnd/useReorderSources.ts:216 (watchUpgrades)
- scenario: A reorder source renders third-party custom-element names that are optional and might never be registered. As its contents change, every undefined name seen is retained in pendingUpgrades and in the browser's whenDefined waiters. Removing the element and even unmounting the reorder source only removes callbacks from the sets. The names and waiting sets remain for the lifetime of the registry, and visiting more distinct names grows the cache.
- evidence: read
- severity: low
- size: function
- cause: pending definition entries have no removal or bound
- confidence: sure

## A gap in a frozen grid row probes the scrolling row underneath
- where: src/react/dnd/useDropIntentTarget.ts:219 (cellProbePoint)
- scenario: Enable cell drops on a grid with a column gap and a sticky first row, then scroll until an empty cell in a later row passes under one of the frozen headings. Hover in the column gap immediately after that heading. The sticky probe requires the point to be inside a pane's exact rectangle, so it leaves the scrolled y coordinate intact. The grid counts the gap as part of the preceding column and can offer the empty cell in the later row. The gap after the visible frozen heading should probe the heading's row, just as the heading itself does.
- evidence: read
- severity: medium
- size: function
- cause: sticky probing excludes grid gaps that belong to a cell
- confidence: likely

## A nested stack ignores an enclosing resolver's wider split band
- where: src/react/dnd/useDropIntentTarget.ts:1015 (useDropIntentTarget)
- scenario: Place a stack inside a vertical strip whose dropIntent callback uses resolve({ split: true, band: 0.4 }). Hover over the shown stack pane at 30 percent of the stack's width and halfway down its height. The enclosing strip would split to the left there, but the stack tests its own default 25 percent band and keeps the pointer. The engine never calls the enclosing resolver and offers a drop into the stack instead.
- evidence: read
- severity: medium
- size: design
- cause: handoff eligibility hardcodes the default instead of consulting the enclosing resolver
- confidence: sure

## The external tab strip loses its selection when the header fills the stack
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Render one tab strip in a stack's overlay and another outside the layout scope, then resize the stack until its configured header fills the viewport. The stack still places its selected tab with a zero-height body and gives it a header. The scoped strip reports that tab as active, but the external strip calls shownChildren, which excludes bodies too small for focus navigation, and reports no active tab. Both strips should identify the tab selected by the layout.
- evidence: read
- severity: low
- size: function
- cause: focus navigability used as a proxy for tab selection
- confidence: sure

## Replacing an insertion resolver leaves the stationary hover on its old seam
- where: src/react/dnd/useDropTarget.ts:113 (useDropTarget)
- scenario: Keep the pointer still over a target during a drag. Change a toolbar setting that switches getInsertionIndex from a function returning the first seam to one returning the last seam. The committed callback changes, but the registration options retain their identity because the callback is still present. No registration update requests a new sample, so the hover and visible preview keep the first seam. Releasing at the same point samples the replacement callback and lands at the last seam.
- evidence: read
- severity: medium
- size: function
- cause: resolver changes update a ref without invalidating hover
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
