## Navigation overrides accept panes under hidden ancestors
- where: src/focus/resolve.ts:111 (builtinResolve), src/focus/resolve.ts:186 (resolveNavigation)
- scenario: Hide a group containing a visible focus-capable panel, then navigate from a different group with a strategy or policy that returns that panel. Hiding the group leaves the panel's own lifecycle visible. The override wins and keyboard focus goes to a pane the user cannot see. The unusable answer should defer to the next resolver.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: visibility check ignores ancestors
- confidence: sure

## A navigation policy on one store suppresses policies on other stores
- where: src/focus/resolve.ts:173 (resolveNavigation)
- scenario: A host with two independent stores uses a policy on the first to resolve an intent in the second before deciding whether to handle it locally. If the second store's policy returns null to disable that move, the nested resolution still returns a built-in destination. The recursion guard should let the independent store consult its policy.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: function
- cause: module-wide reentrancy flag
- confidence: sure

## Global focus succession skips empty focusable containers
- where: src/focus/successor.ts:29 (firstLeafDepthFirst)
- scenario: Hide the only panel in one root while another root holds a visible focusable panel with container capability and no children. Geometry navigation can reach that empty panel, but succession returns null and announces that nothing is left to focus. The empty panel should qualify as a leaf.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: line
- cause: leaf test rejects container capability
- confidence: sure

## Stack focus succession can target a tab the stack keeps unplaced
- where: src/focus/successor.ts:57 (chooseSuccessor)
- scenario: Show three tabs A, B, C in a stack with B active and fallback set to prev. Focus B and hide it. The stack synchronously selects A, then succession chooses C as the next lifecycle-visible sibling. The caret has no visible C wrapper to land on and should follow the tab that is now shown.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts, src/store.ts
- size: design
- cause: successor ranking ignores stack selection
- confidence: sure

## A focusable dock disappears from navigation when its last child is hidden
- where: src/focus/navigable.ts:38 (navigableLeaves)
- scenario: Leave a visible focusable dock open at a positive size and hide its only child. Layout treats the dock as empty, but navigation still descends into its raw child list, skips the hidden child and never considers the dock itself. Removing the child makes the same dock immediately navigable.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: raw child count defines a leaf
- confidence: sure

## Navigation excludes a dock that the collapse policy has opened for a drag
- where: src/focus/navigable.ts:46 (navigableLeaves)
- scenario: Configure collapse({ dragTo: 64 }) for an empty focusable dock and begin dragging an item the dock accepts. The React layout passes the drag to the collapse policy and publishes the open dock's rect. Navigating during the drag still skips the open dock because the navigation query sees its resting extent of zero.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts, src/focus/resolve.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: collapse query omits the current drag
- confidence: sure

## Strategy navigation receives siblings that are absent from its layout
- where: src/focus/resolve.ts:96 (builtinResolve)
- scenario: A custom strategy implements its normal rightward neighbor rule by walking its item list. With A, B, C in order and B hidden, layout hands it A and C but navigation hands it A, B, C. The strategy chooses B, its answer is discarded, and generic geometry can pick a pane in a different container instead of C. The strategy should see the children it actually lays out.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: navigation constructs a separate unfiltered item list
- confidence: sure

## The next and previous intents stop at subgroup boundaries
- where: src/focus/types.ts:11 (NavIntent), src/focus/resolve.ts:120 (builtinResolve)
- scenario: Put one navigable pane A in a group and pane B in the next group. A host using the exported next intent to follow documented document order gets null from A despite B being the next leaf. The inverse move from B also stops.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: sibling order substituted for document order
- confidence: sure

## Move announcements use the pre-move view under throttling
- where: src/focus/announcer.ts:21 (positionIn), src/focus/announcer.ts:53 (bindAnnouncer)
- scenario: With a throttled store, flush the focused Editor in the main group and a single pane in Sidebar, then move Editor to Sidebar. The move event is synchronous while Sidebar's published order still has only its original pane. The live region says Editor moved to Sidebar, position 0 of 1, instead of position 2 of 2.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts, src/focus/name.ts
- size: function
- cause: synchronous mutation event reads lagged state
- confidence: sure

## A same-slot move is announced as a relocation
- where: src/focus/announcer.ts:53 (bindAnnouncer)
- scenario: With A focused at index 0, call moveNode(A, itsCurrentParent, 0). The move event has equal parent ids and indexes, but the live region says A moved to its current position even though its position and focus did not change.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: move listener ignores equal endpoints
- confidence: sure

## Declining a focus successor produces an announcement that no targets remain
- where: src/focus/announcer.ts:50 (bindAnnouncer)
- scenario: Configure successorPolicy to return null so a host can deliberately release focus when Editor closes, and leave Sidebar visible and focusable. Closing Editor announces “Nothing left to focus” even though the policy declined to choose an available target.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts, src/store.ts
- size: design
- cause: the same null represents refusal and exhaustion
- confidence: sure

## Whitespace-only titles suppress the accessible name fallback
- where: src/focus/name.ts:14 (accessibleName)
- scenario: A panel with an editable title receives a title containing only spaces. The function returns the spaces for its React aria-label and move announcements, leaving the pane unnamed instead of using its kind and sibling index.
- evidence: read
- severity: low
- fix: src/focus/name.ts
- size: line
- cause: length check accepts whitespace-only names
- confidence: sure

## Bulk reordering the focused pane produces no announcement
- where: src/focus/announcer.ts:59 (bindAnnouncer)
- scenario: Focus A in the order [A, B], then call setChildOrder(parent, [B, A]). The focused pane visibly moves to position 2, but the setter emits no node.reordered event and the live region stays silent. Calling reorderInParent(A, 1) for the equivalent change announces the move.
- evidence: read
- severity: low
- fix: src/store.ts, src/focus/announcer.ts
- size: design
- cause: bulk order changes lack an announcement event
- confidence: sure

## Move announcements count siblings withheld by layout
- where: src/focus/announcer.ts:21 (positionIn)
- scenario: Reorder a focused pane in a stack while its activeId stays fixed. The other tabs' panel nodes retain visible lifecycle state but get no placements. The announcement reports the pane's position among all tabs even though the position helper promises to count siblings that pane navigation reaches.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: lifecycle state substitutes for layout visibility
- confidence: sure

## Reverse cycling enters at the beginning when the focused pane loses its placement
- where: src/focus/resolve.ts:139 (builtinResolve)
- scenario: A host changes the page or zoom while a pane on the old page is focused, leaving its id focused in the store but outside the navigation ring. With at least two placed panes on the new page, the cyclePrev intent returns the first one, just like cycleNext. Reverse entry should start at the last reachable pane.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: line
- cause: missing-source fallback ignores direction
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 15 findings, files read: 7 -->
