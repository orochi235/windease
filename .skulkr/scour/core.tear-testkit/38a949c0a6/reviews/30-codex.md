## A new float can restore the preceding float strategy after a land hook replaces it
- where: src/tear.ts:322 (floatNode)
- scenario: A mounted destination strategy's land hook changes its container to a different strategy using the hook's Store. floatNode captures the installation after moveNode has run land, pairing the old float implementation with the new installation token. With the host detached, or when its registry resolves a strategy without a float hook, floatContext still returns the outgoing implementation and a later wrap can write its old placement or state into the new strategy.
- evidence: read
- severity: medium
- size: function
- cause: installation captured after the move's strategy hooks
- confidence: sure

## An unmeasured float discards the previous layout extent for slot replacement
- where: src/tear.ts:324 (floatNode)
- scenario: An imperative caller floats a pane with a custom state-backed strategy that supplies release and place, but no replace, and provides a container extent. The caller then repositions the pane with a second floatNode call using only the required at field. With no measured host, a subsequent stack or split over the pane cannot recover its rectangle because the second call erased the known extent. prepareFloatSlot skips the transfer and the wrapper loses the pane's position.
- evidence: read
- severity: low
- size: function
- cause: optional viewport overwrites an existing extent for the same installation
- confidence: sure

## A resize lock can be bypassed when float placement changes after the move links the pane
- where: src/tear.ts:313 (floatNode)
- scenario: A custom float hook returns an x/y patch when a destination resident is an empty collapsed group, and additionally writes span when that resident expands. Float a resize-locked tab out of a descendant stack that will become empty when the tab leaves. A collapse policy reading the live tree can change the resident's answer between the two float evaluations. The first patch passes validation, then the second patch is applied with force and changes the locked span.
- evidence: read
- severity: medium
- size: line
- cause: only the preliminary patch receives resize validation
- confidence: sure

## Wrapping a measured pane can give the float hook the wrong extent for coordinate inversion
- where: src/tear.ts:637 (prepareFloatSlot)
- scenario: Wrap a positioned window under a Warp strategy that composes an extent-sensitive tilt with a state-backed float hook providing release and place but no replace. prepareFloatSlot reads the old window's displayed origin and knows its rectangle, then calls place with the new id and no size, incumbent, or incoming item. Warp uses point inversion instead of its rectangle-origin inversion. After stacking or splitting, the wrapper renders at a different top-left even if its extent matches the old pane's.
- evidence: read
- severity: low
- size: function
- cause: slot transfer omits the size already known from the incumbent
- confidence: sure

## Imperative floating ignores the destination host's viewport
- where: src/tear.ts:391 (evaluateFloatPlacement)
- scenario: Mount a desktop composed with a Warp pass in a measured ContainerHost and use the documented floatNode call with at and size. Only an explicit input.container reaches the float hook. Warp skips its inverse transform without that value, so a window requested at a given container-local point renders elsewhere despite the mounted host having the viewport.
- evidence: read
- severity: medium
- size: function
- cause: viewport lookup is missing from imperative float placement
- confidence: sure

## A float strategy's own size can be mistaken for the original pane size
- where: src/tear.ts:401 (evaluateFloatPlacement)
- scenario: A custom float hook owns the size placement key, as in the tear tests. Float a pane with no consumer placement size into that strategy without input.size, then transfer it to desktop with input.size and from set to the original strategy. The transfer clears the old size but records it as priorPlacementSize. Docking from desktop then writes that obsolete float-owned size into the stack, where it should have been cleared.
- evidence: read
- severity: low
- size: function
- cause: prior size capture ignores ownership of an unsized float's placement key
- confidence: sure

## Plain seam proposals notify observers after only the first pane changes
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatchStrategyAffordance)
- scenario: Dispatch the two-pane seam fixture that proposes changing sizes from 100/100 to 120/80. A node.placementChanged listener on the first pane reads 120/100 and can move the second pane away before its patch is applied. Ordinary proposals call commit outside a transaction, so the loop observes that move and drops the second patch. A seam observer should first see the fully committed 120/80 state.
- evidence: read
- severity: medium
- size: line
- cause: only proposals with an atomic callback open a transaction
- confidence: sure

## The affordance driver drops the desktop move permission
- where: src/test-utils/dispatch-strategy-affordance.ts:32 (dispatchStrategyAffordance)
- scenario: Drive a desktop title-band drag with fixture geometry and an item whose Store node is now move-locked. Desktop's dispatch emits x/y proposals marked REQUIRES_UNLOCKED_MOVE. ContainerHost checks the marker at commit, but the test driver ignores it and applies the coordinates, so direct layout tests exercise a move that the same production affordance refuses.
- evidence: read
- severity: low
- size: function
- cause: proposal move-permission metadata is ignored
- confidence: sure

## The packing contract accepts max-side sorting implemented as height sorting
- where: src/test-utils/pack-contract.ts:411 (describePackContract)
- scenario: Regress the shared packQueue max-side key to height. Both orders pick box-9 (42 by 155) as the first item in assortedBoxes(40), and both order the proportional single-row fixture identically. The equal-key fixture uses identical squares and the sort-list tests never use max-side. Every max-side check still passes even though a 140-by-25 box should precede a 42-by-100 box under max-side.
- evidence: read
- severity: low
- size: function
- cause: fixtures never distinguish max-side from height
- confidence: sure

## A transferring pane's measurement is omitted from the float hook input
- where: src/tear.ts:389 (evaluateFloatPlacement)
- scenario: An imperative caller floats a content-sized pane into a tilted Warp desktop, passes the destination extent, and omits input.size so the pane keeps its natural size. The source ContainerHost has a positive measurement and the pane may have no preferredSize. The incoming layout item comes from nodeToLayoutItem alone, so Warp cannot use the natural size to invert the rectangle origin. Once the pane is measured at the destination, the rendered corner differs from the requested point.
- evidence: read
- severity: low
- size: function
- cause: incoming projection bypasses the source host's natural measurement
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
