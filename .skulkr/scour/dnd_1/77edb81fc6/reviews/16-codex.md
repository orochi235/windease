## DragController performs DOM reads and writes from a non-adapter module path
- where: src/dnd/DragController.ts:62 (rectOf)
- scenario: The controller is the DOM host for DragEngine, but its implementation lives outside src/react/ and the *-dom.ts adapter paths. Registering a destination and sampling a drag there reads element geometry and computed styles, and reflectHover writes attributes. The DOM operations belong in an adapter under the audit's core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM host implementation in a core module path
- confidence: sure

## Edge scrolling stalls at the origin of a column-reverse scroller
- where: src/dnd/DragController.ts:126 (scrollAxis)
- scenario: Register a column-reverse flex viewport with overflow and a drop target inside it. At its bottom, scrollTop is zero and travel toward the top is negative. With the cursor just inside the scroll ramp, a subpixel write can round to zero. The remaining-room check requires scrollTop > 0 for negative travel, so it throws away the fractional step and stops scheduling frames although the list can scroll up.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: vertical scrolling assumes a nonnegative offset range
- confidence: likely

## A headless drop projects a page assignment that the move never writes
- where: src/dnd/DragEngine/accept/prospective.ts:86 (prospectiveItems)
- scenario: Use DragEngine with an assigned pager and no attached ContainerHost. Drag an item carrying page 2 into the pager while it shows page 0. The acceptance policy sees the item on page 0, but a successful move carries page 2 across. With no host, the pager's land hook never runs. The policy can approve an arrival assuming it will be visible on the current page when it lands on another.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: unconditional projection of a host-only landing hook
- confidence: sure

## A forwarded pager's drop policy sees the wrong arrival page
- where: src/dnd/DragEngine/accept/prospective.ts:114 (prospectiveItems)
- scenario: Attach a ContainerHost using desktopStrategy(pageStrategy(...)), show page 1, and drag an icon into it. Desktop forwards the pager's landing hook, which assigns the icon to page 1. The prospective list deletes the carried page and only assigns a replacement when the registered strategy object is itself a pager. An acceptPolicy that inspects the arriving icon's page receives undefined and can refuse an arrival it would allow on page 1.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout/page.ts
- size: design
- cause: page projection recognizes only a top-level pager
- confidence: sure

## Docking onto a tab can bypass a newly set arrange lock
- where: src/dnd/DragEngine/commit/drop.ts:56 (commitDrop)
- scenario: Drop a floating pane onto a tab in a tear-enabled stack. A synchronous transaction.begin listener for dockStack sets lock.arrange on the stack before the move. The destination guard rechecks identity, strategy, and coalescing. dockNode checks move permissions, and setActiveChild forces the selection update. The tab arrives and becomes active despite the lock that would refuse the structural drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: dock transaction rechecks destination identity without rechecking arrange permission
- confidence: sure

## A strategy exception during final permission checking escapes drop
- where: src/dnd/DragEngine/engine.ts:367 (DragEngine.drop)
- scenario: Release over a new target with a canAccept hook that reads validated application configuration. The release sample succeeds and publishes the hover. A synchronous drag-state subscriber then updates that configuration so the hook throws. Gesture.release calls the hook again outside the engine's sample catch, clears the drag, and rethrows through drop and the pointerup handler. The same exception during the release sample is handled as a refused drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release-time permission check outside the exception handler
- confidence: sure

## A structural drop can wrap a pane already hidden in store truth
- where: src/dnd/DragEngine/accept/intent.ts:38 (checkIntent)
- scenario: With lifecycle publication throttled, hide the pane under a split drop just before pointerup. The React resolver still uses the published visible child and its measured rect, so it returns a split onto that pane again on release. The intent check reads its live membership but never checks live visibility. The store creates a visible wrapper around the dragged pane and the hidden pane. The structural drop should be refused once the pane is hidden in truth.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: line
- cause: onto-child truth read checks membership only
- confidence: sure

## Ordinary destinations evaluate a different page value from the one a move preserves
- where: src/dnd/DragEngine/accept/prospective.ts:87 (prospectiveItems)
- scenario: Move a pane carrying page 2 from an assigned pager into an ordinary strip. A destination acceptPolicy uses the retained placement metadata to distinguish panes assigned to different pages. The projected item has no page, but moveNode into a strip keeps page 2. This can wrongly accept or refuse the move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: line
- cause: clearing a carried placement key regardless of destination strategy
- confidence: sure

## The stored start point can drift away from the drag's published cursor
- where: src/dnd/DragEngine/engine.ts:219 (DragEngine.tryBegin)
- scenario: A headless pointer adapter reuses a typed Point object for event samples. It passes that object to tryBegin, then updates its coordinates during a below-threshold press or on an unrelated pointer event without calling updateHoverByPoint. Calling drop() without a point before the next sample uses the mutated coordinates and can drop into a different target from the cursor stored in the drag state.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: lastSample retains the caller's mutable start point
- confidence: sure

## Overflow clipping excludes fixed targets that visibly escape their ancestors
- where: src/dnd/DragController.ts:108 (targetBounds)
- scenario: Register a drop target on a position: fixed overlay mounted inside an overflow: hidden panel whose ancestors establish no fixed containing block. The overlay is viewport-relative and can be visible outside the panel. Hit-testing intersects its rect with every overflow ancestor anyway, so dropping on the visible portion outside the panel misses it.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: overflow clipping follows ancestry without regard to the containing block
- confidence: sure

## A deferring acceptance policy can rewrite the cell that gets committed
- where: src/dnd/DragEngine/accept/check.ts:235 (policyVerdict)
- scenario: A grid drop resolver returns cell (2, 1). An acceptPolicy normalizes the projected item's cell to column 0 while testing its own rule, then returns undefined to defer. The projected placement's cell is the candidate's own cell object. Copying the items array leaves that object shared, so the built-in strategy checks column 0 and drop commits column 0 even though the resolver selected column 2.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: acceptance policy receives aliases into the armed drop
- confidence: sure

## Editing projected size hints in an acceptance policy can mutate the store on hover
- where: src/dnd/DragEngine/accept/check.ts:235 (policyVerdict)
- scenario: An acceptPolicy rounds a projected child's preferredSize.w to the nearest unit for its own capacity calculation. The hints wrapper is fresh but preferredSize is the store's nested object. Changing it through the typed policy context edits live node data even if the policy rejects the drop, without replacing the node or notifying subscribers.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: projected hints share nested objects with live node records
- confidence: sure

## A registered target keeps accepting drops after its container is hidden
- where: src/dnd/DragEngine/accept/check.ts:61 (checkAccept)
- scenario: A store with delayed lifecycle publication hides a destination during a drag. Its DOM registration still reports the prior visible rectangle at release. The engine reads the destination from truth but takes only its container capability, so the drop reparents the pane into the hidden container. As soon as publication catches up the pane disappears with its new parent. The target should stop accepting when its live lifecycle becomes hidden.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: line
- cause: destination lifecycle omitted from live acceptance checks
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 13 findings, files read: 8 -->
