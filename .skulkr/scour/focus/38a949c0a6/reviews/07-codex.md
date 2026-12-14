## Focusing a pane inside a transaction announces its automatic raise as a move
- where: src/focus/announcer.ts:84 (bindAnnouncer)
- scenario: Wrap focusNode(A) in store.transact while A is below another pane in a desktop with raise: 'focus'. The nested 'raise' transaction emits no begin event, so the automatic reorder speaks "A moved to position 2 of 2" alongside the focus announcement. The same focus call outside the wrapper correctly leaves the automatic raise silent.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/events.ts
- size: design
- cause: reorder origin inferred from outer transaction label
- confidence: sure

## A move into a stack can announce a position occupied by the outgoing tab
- where: src/focus/announcer.ts:76 (bindAnnouncer)
- scenario: Move focused Editor to the end of a stack configured with show: 'dropped' that currently displays Search. At node.moved, Search still has the stack's placed rect, while Editor is counted unconditionally. The live region says "Editor moved to Stack, position 2 of 2" although Editor replaces Search and is the sole placed child. The move event precedes showArrival, and the React binding publishes its geometry on render.
- evidence: read
- severity: medium
- size: design
- cause: new child order combined with pre-move layout
- confidence: sure

## Navigation overrides can focus a collapsed dock that built-in navigation excludes
- where: src/focus/resolve.ts:131 (builtinResolve), src/focus/resolve.ts:206 (resolveNavigation)
- scenario: A strip contains Editor, an empty focusable Dock collapsed to 24 px, and Preview. The host reports the Dock's positive rect with isCollapsed(Dock) true. A custom strategy that selects the next item in order, or a navigation policy specifically asking for Dock, wins on visibility and size checks alone. The default geometric resolver skips Dock and can reach Preview. Both override paths should reject the held pane and continue resolving.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: override validation ignores collapse state
- confidence: sure

## Next and previous cannot start from a focused recursive panel
- where: src/focus/resolve.ts:142 (builtinResolve)
- scenario: A row contains a focusable recursive panel A with a visible child, followed by focusable sibling B. A host calls focusNode(A), then requests next from A. siblingsOf filters A out because it has a child, so indexOf returns -1 and the request stops despite B being the next navigable sibling. First and last can still resolve candidates from the same source.
- evidence: read
- severity: medium
- size: function
- cause: source position looked up in destination-only list
- confidence: sure

## Closing a pane skips the children of a shown sibling group
- where: src/focus/successor.ts:96 (chooseSuccessor)
- scenario: An earlier root contains a visible focusable pane. A later strip root contains focused Editor followed by a shown non-focusable group with a visible focusable child. Closing Editor skips the group in the direct sibling search, bypasses the descendant search because strip provides no shown filter, then focuses the earlier root. The documented successor order checks shown descendants of siblings before searching other roots.
- evidence: read
- severity: medium
- size: function
- cause: descendant search gated on optional strategy visibility set
- confidence: sure

## Focus succession can enter a member group that has never been shown
- where: src/focus/successor.ts:60 (firstLeafDepthFirst), src/focus/successor.ts:19 (isFocusable)
- scenario: Use the mounted-group setup covered by navigable.test.ts, with a registered member group that has never been shown and a shown child inside it. Place that branch before a root with a visible focusable pane. When focus leaves a third root, the depth-first successor search enters the unshown group because it has childOrder entries and focuses its child. Navigation excludes that group because the mounted-container exception applies only to roots. A visible candidate elsewhere should win.
- evidence: read
- severity: medium
- size: function
- cause: mounted-root rendering exception applied to member containers
- confidence: sure

## Automatic raise can put the chosen stack successor behind another tab
- where: src/focus/successor.ts:87 (chooseSuccessor)
- scenario: A stack has visible children A, B, C in that order, no explicit activeId, and raise: 'focus'. A is showing and has focus, which can be set with restoreFocus without raising. Unregister A. Succession filters A out and correctly predicts B will show, then focuses B before unregister removes A. The automatic raise moves B after C. Once A is removed, the stack shows C while the store focuses withheld B.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/store/focus/focus.ts
- size: design
- cause: successor focus reorders the stack after visibility prediction
- confidence: sure

## Reverse cycling can get stuck between two auto-raised windows
- where: src/focus/resolve.ts:81 (cycleOrder)
- scenario: A desktop with raise: 'focus' has three sized windows A, B, C without explicit positions. Desktop assigns their cascade coordinates from child order. Start with C focused in order A, B, C. Shift+F6 selects B and raises it, so the next geometry is A, C, B. The next Shift+F6 picks C and restores the original order. Repeated reverse cycling never reaches A.
- evidence: read
- severity: medium
- size: design
- cause: cycling re-sorts geometry that changes on focus
- confidence: sure

## Focus succession picks a zero-width dock over a visible pane
- where: src/focus/successor.ts:88 (chooseSuccessor)
- scenario: A strip with collapse() contains focused Editor, an empty focusable Dock held at zero width, and visible Preview. Hide Editor. The direct-sibling search accepts Dock because it is lifecycle-visible and focusable, though strip lays it out at zero width and navigableLeaves excludes it. The store focuses the invisible Dock instead of continuing to Preview.
- evidence: read
- severity: medium
- size: design
- cause: successor eligibility ignores zero-extent collapse
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 9 findings, files read: 7 -->
