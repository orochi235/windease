## A controlled insert runs its host callback outside the drop transaction
- where: src/dnd/DragEngine/commit/drop.ts:135 (commitDrop)
- scenario: A registered order owner synchronously applies a cross-container proposal with two store setters and its second setter throws. The first setter and its events have already committed by the time the drop catches the exception. A cell drop reaches the same host callback inside the gesture's transaction, and Transactions explicitly says controlled order callbacks run inside the transaction.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: ordinary controlled inserts dispatch outside store.transact
- confidence: sure

## Tear sizing skips the drag-aware collapse policy used by the rendered stack
- where: src/dnd/DragEngine/commit/tear.ts:131 (tearSizeReader)
- scenario: A tear-enabled stack uses a custom stack layout that reads LayoutItem.collapse when sizing the body. A collapse policy gives an empty container tab a different extent while a drag is active. The rendered layout uses that extent but the tear lays it out again without the active drag. With no tearSize the floating pane receives the body size for the idle policy answer instead of the one on screen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: collapse query omits the active drag
- confidence: sure

## Tear admission can seed a full layout on each pointer sample
- where: src/dnd/DragEngine/accept/check.ts:114 (checkAccept)
- scenario: Tear a tab toward a floating ancestor using a custom float hook with an initialState that sorts its initial panes, or that derives state by laying them out. Before checking whether admission even needs the projected state, checkAccept calls floatPlacementFor. That invokes initialState on the ancestor's residents every time if state has not been persisted. Pointermove repeatedly pays the full initialization cost, which can exceed the O(items) admission budget even for an accept-all target.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: unconditional float-state projection seeds unpersisted state each time
- confidence: sure

## Drop admission evaluates collapse with the incoming pane's old placement
- where: src/dnd/DragEngine/accept/prospective.ts:70 (prospectiveItems)
- scenario: An app's collapse policy keeps an empty tool group open when it has a fixed grid cell and collapses it otherwise, reading the group's placement through getNode(id). When the group is dragged to a cell, the projected record passed to collapse carries its original placement. The new cell is applied only to the LayoutItem afterward. A destination canAccept that refuses collapsed arrivals therefore rejects the drop even though the committed cell would hold the group open. Clearing a fixed cell on an insert gives the opposite mismatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse projection is built before applying arrival placement
- confidence: sure

## A hidden-content subtree can still claim a drop
- where: src/dnd/DragController.ts:172 (targetBounds)
- scenario: Keep a registered, laid-out nested pane mounted while a CSS transition switches an ancestor to content-visibility: hidden. The browser suppresses painting descendants but can still return boxes for their geometry reads. The controller just clips to the ancestor's viewport and treats the pane as a visible target inside it, letting the invisible inner target steal a drop from the visible outer surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content-visibility suppression treated as an overflow clip
- confidence: likely

## Unregistering a target leaves its shadow-root scroll listener active
- where: src/dnd/DragController.ts:666 (bindWindowScroll)
- scenario: A drag remains active as a host repeatedly replaces shadow-root drop targets, for example when virtualizing web components. Removing a registration leaves its root and scroll listener in roots. Cleanup only runs on drag end or when discovering a new root and skips roots whose hosts remain connected. Withdrawn targets on connected hosts can accumulate listeners for the rest of the drag, and scrolls in those roots keep triggering drag resamples.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll listener lifetime tracks drag and host connectivity only
- confidence: sure

## Stack commit keeps the docking decision made before the wrapper ID callback
- where: src/dnd/DragEngine/commit/drop.ts:60 (commitDrop)
- scenario: In a headless engine, drag a tiled child of floatingStrategy(stripStrategy) onto a pane to create a tear-enabled stack. No admission policy needs a wrapper ID during hover. The host's makeStackId callback switches the source to floating while allocating the ID. Final admission projects the docking cleanup using the now-floating source, but dropStack receives the pre-callback undefined strategy. Without a mounted ContainerHost to supply separate float-wrapper cleanup, the committed tab retains its floating placement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: docking strategy captured before host callback and final admission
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

<!-- done: 7 findings, files read: 8 -->
