## A live child filter can change without invalidating showing answers
- where: src/showing.ts:417 (childrenShowing)
- scenario: A ContainerHost includeChild callback closes over the set of IDs the app currently displays. Query showing, then remove a pane from that set and let the host detect the changed filter and re-layout. Without a store write or geometry input replacement, showing reuses its previous open answer for the filtered pane. DragEngine's drop-branch check can still accept that target, and focus succession can still consider it. A fresh answer must follow the host's changed filter result.
- evidence: read
- severity: medium
- size: function
- cause: memo keys on filter identity even when filter results change
- confidence: sure

## Drop visibility scans a strategy's shown list once per pane
- where: src/showing.ts:291 (askHost)
- scenario: Hover a nested drop target in a large strip or grid with a viewport and hundreds or thousands of visible children. The drop-branch check asks showing for that parent. For each placed pane, showing linearly searches the strategy's full shownChildren array, taking quadratic time on a fresh pointer sample. The viewport-free eligible.includes loop has the same scaling. Set membership would keep this part of the hover check linear.
- evidence: read
- severity: medium
- size: function
- cause: repeated linear membership checks
- confidence: sure

## Flow containers report filtered children as eligible for focus and drops
- where: src/showing.ts:118 (askHost)
- scenario: Attach a host to a container with hints.render set to flow and use includeChild to exclude a visible pane. The branch query returns unknown based on lifecycle alone, which both ENTERABLE and DROPPABLE accept. Focus succession can select the excluded pane, and the drag engine can accept a target in its subtree when the target is registered. A pane excluded by the host should be filtered in flow as well as in a placed layout.
- evidence: read
- severity: medium
- size: function
- cause: flow shortcut bypasses the host filter
- confidence: sure

## Focus succession misses the survivor of a group dissolved inside a flow container
- where: src/showing.ts:118 (askHost)
- scenario: Put a two-tab autoUnsplit group and another focusable pane under a flow container. Destroy the focused tab so the group dissolves and promotes the other tab into its slot. The focus query follows the survivor's projected parent, but that parent's showing answer still lists the old group's ID. The missing survivor is read as hidden, so focus can jump to the other branch even though the survivor will occupy the vacated slot.
- evidence: read
- severity: medium
- size: function
- cause: flow shortcut bypasses projected slot replacement
- confidence: sure

## A drag-expanded pane can bypass zoom's visibility check before layout
- where: src/showing.ts:329 (askHost)
- scenario: In a headless strip with zoom naming pane A, register drop bounds for a second empty container B and use a collapse policy that enlarges B during a compatible drag. Without a measured viewport, the strip's shownChildren query returns only A. Showing nevertheless replaces B's unplaced result with open because the drag increased its collapse extent. The branch check can accept B even though the zoomed strip never places it. The viewport path preserves unplaced in this case.
- evidence: read
- severity: medium
- size: function
- cause: drag expansion overrides strategy exclusion
- confidence: sure

## The core page-coordinate converter reads live window scroll
- where: src/space.ts:121 (toPage)
- scenario: The React geometry publisher passes ownerDocument.defaultView directly into toPage when publishing a root box. The core converter reads the live Window.scrollX and scrollY properties. Read those DOM values in the React adapter and pass the converter a plain scroll offset, as useFlowGeometry already does.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: live window passed to a core coordinate conversion
- confidence: sure

## Re-enabling trace can suppress the current drag target
- where: src/trace.ts:113 (traceChanges)
- scenario: With dnd tracing on, hover a target so the engine logs its current answer. Disable tracing and re-enable it while the pointer is stationary. When the pointer moves again over the same target, the existing tracer still remembers the last message and suppresses the answer. Re-enabling tracing should invalidate that remembered message even when there were no pointer samples while it was off.
- evidence: read
- severity: low
- size: function
- cause: deduplication resets only on a sample taken while disabled
- confidence: sure

## Files read
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-getter.ts
src/strategy-state.ts
src/tear.ts
src/trace.ts
src/turn-dom.ts

<!-- done: 7 findings, files read: 13 -->
