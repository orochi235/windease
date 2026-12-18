## Insertion geometry helpers read the DOM from a core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: The DOM drop binding enumerates and measures a container's children through the same core module that supplies headless midpoint arithmetic. The enumeration and measurement must live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM harvesting colocated with core geometry
- confidence: sure

## Paint-stack hit testing reads the DOM outside a DOM adapter
- where: src/dnd/paint-stack.ts:13 (topmostAt)
- scenario: Resolving overlapping drop targets queries browser paint order and traverses DOM and shadow roots in a module outside React and the designated DOM adapters. The browser queries belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack-dom.ts
- size: function
- cause: browser hit testing in a core module
- confidence: sure

## A strategy-withheld branch can still win drop hit testing
- where: src/dnd/DragEngine/tree.ts:33 (dropBranchVisible)
- scenario: A headless host registers drop targets inside two tabs of an assigned page strategy wrapping a stack. After changing to page 1, a page-0 branch with registered geometry still qualifies. The selection's includes check returns false for the off-page tab, so the visibility check skips it and lets the stale deeper target win. A branch withheld by the current page should be skipped. Likewise, the stack-only check never consults a strip parent's zoom, so an overlapped registration in a zoom-withheld sibling can still win.
- evidence: read
- severity: medium
- size: function
- cause: drop visibility uses stack membership as a proxy for rendered children
- confidence: sure

## Checking one target under a paged stack rebuilds the sibling list for every tab
- where: src/dnd/DragEngine/tree.ts:34 (dropBranchVisible)
- scenario: Hover a registered container in the active tab of an assigned pager wrapping a stack with many visible tabs. The filter calls stack.includes for every sibling. In an assigned pager, each call rebuilds and filters the entire sibling list, so one branch check takes quadratic work per hover sample. The active-tab calculation can filter the list once.
- evidence: read
- severity: medium
- size: function
- cause: per-child membership lookup inside a full sibling scan
- confidence: sure

## A flow container retaining a stack strategy ID absorbs a stack drop without creating tabs
- where: src/dnd/DragEngine/tree.ts:181 (wraps)
- scenario: A flow-rendered container retains strategy ID stack and a registered resolver returns a stack intent onto one of its children. The plan sees flow and reserves a new stack wrapper. At commit, dropStack and store.stackNodes use stackIncludes, which still recognizes the built-in stack by ID. They move the dragged child into the existing flow container instead of creating the planned wrapper, so the two children stay ordinary flow siblings.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/focus/strategy-visibility.ts, src/store/wrap.ts
- size: function
- cause: planning and commit use different stack membership rules
- confidence: sure

## A headless strategy override for the stack ID is ignored when planning a stack drop
- where: src/dnd/DragEngine/tree.ts:182 (wraps)
- scenario: A headless DragEngine uses getStrategy to resolve the existing parent's strategy ID stack to a custom non-stack strategy. An onto-child stack drop should wrap that child. layoutStrategyFor returns the built-in fallback before the supplied strategy is noted, so the planner calls stackIncludes against the built-in and joins the existing parent instead.
- evidence: read
- severity: medium
- size: function
- cause: built-in fallback takes precedence over the engine strategy lookup
- confidence: sure

## Hand-set split previews keep showing a split after the onto-pane is hidden
- where: src/dnd/hand-preview.ts:75 (tryHandPreview)
- scenario: Set a host preview to split an incoming pane beside B, then hide B while the preview is still set. B remains in the same parent, so the branch check passes, and the store allows the trial to wrap the hidden child. The wrapper and incoming pane can still appear in the preview. An actual drag release refuses a split onto hidden B.
- evidence: read
- severity: medium
- size: function
- cause: hand previews skip the split target's lifecycle check
- confidence: sure

## A controlled cell drop reports the requested cell even if the trial changed it
- where: src/dnd/controlledOrder.ts:98 (commitControlled)
- scenario: A host attaches a custom grid strategy whose documented land hook snaps incoming drops in the first column to the next column. A cross-parent drop into a controlled order is tried and accepted with the snapped cell. The callback receives the original resolver cell instead, so applying the cell proposal can restore the unsnapped placement that the trial never accepted.
- evidence: read
- severity: medium
- size: function
- cause: the callback reads the plan's cell instead of the settled trial placement
- confidence: likely

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 8 findings, files read: 18 -->
