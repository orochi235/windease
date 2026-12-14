## Throttled moves announce a position from before the move
- where: src/focus/announcer.ts:22 (positionIn)
- scenario: Enable notify throttling, focus Editor and let it publish, then move it into Sidebar alongside one pane. The synchronous move listener reads Sidebar's published order, which still omits Editor, and announces "position 0 of 1" instead of the committed position among two panes. A reorder likewise announces the old position.
- evidence: read
- severity: medium
- fix: src/focus/name.ts
- size: function
- cause: synchronous mutation listener reads published records
- confidence: sure

## A pending focus change misattributes structural announcements
- where: src/focus/announcer.ts:16 (isFocusInside)
- scenario: With focus dwell enabled, let A publish as focused, then focus B and immediately reorder B before the focus update publishes. Truth already focuses B, but its move is silent because the listener checks A. Reordering A in the same interval instead announces a move for a pane the model has already blurred.
- evidence: read
- severity: medium
- size: line
- cause: published focus mixed with truth ancestry
- confidence: sure

## An explicit successor-policy refusal is spoken as an empty layout
- where: src/focus/announcer.ts:50 (bindAnnouncer)
- scenario: With two visible panels and the documented successor policy that returns null to leave focus unset, close the focused panel. The announcer says "Nothing left to focus" even though the other panel remains available.
- evidence: read
- severity: low
- size: line
- cause: null successor conflates refusal and exhaustion
- confidence: sure

## An empty focusable container is skipped by successor fallback
- where: src/focus/successor.ts:28 (firstLeafDepthFirst)
- scenario: Close the focused pane in one root when the only remaining focus target is a visible panel with a container capability, no children and a usable rect in another root. It belongs to navigableLeaves, but succession returns null and drops focus because fallback excludes every container.
- evidence: read
- severity: medium
- size: line
- cause: container capability used in place of child presence
- confidence: sure

## A moved remembered pane can take focus from an unrelated branch
- where: src/focus/successor.ts:64 (chooseSuccessor)
- scenario: Focus A in focusable group G, move focus elsewhere, then move A out of G while it is blurred. The store's settle path only repairs memories for the currently focused node. Call the exported chooseSuccessor to preview removal of G's remaining child group, which has no eligible siblings. It picks A in its new branch ahead of G itself because the remembered id is never checked for membership in G.
- evidence: read
- severity: low
- fix: src/store.ts
- size: function
- cause: stale remembered focus accepted outside its owning subtree
- confidence: sure

## Focus succession can select a tab the stack withholds
- where: src/focus/successor.ts:55 (chooseSuccessor)
- scenario: In a stack ordered [A, B, C], make B active and focused and configure fallback to prev. Hide B. The store's stack fallback displays A, then chooseSuccessor focuses C because its lifecycle is visible and it comes after B. C has no rendered pane to receive the caret.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: successor order ignores the stack's selected body
- confidence: sure

## Focus overrides can land inside a hidden subtree
- where: src/focus/successor.ts:10 (isFocusable)
- scenario: Hide a group without hiding each child, then have a navigation or successor policy return the id of one of its still-lifecycle-visible children, such as a stale remembered target. The answer passes validation and the store focuses a pane whose wrapper cannot be reached. The navigation resolver's tree walk excludes the same subtree.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts, src/store.ts
- size: function
- cause: local lifecycle checked without ancestor visibility
- confidence: sure

## A focusable rail drops out of navigation when its last child is hidden
- where: src/focus/navigable.ts:39 (navigableLeaves)
- scenario: A focusable panel with a child container collapses to a 24px rail. It is navigable with no registered children. Add a child, then hide it. Layout considers the container empty and returns it to the same rail, but walking the still-registered child causes navigation to skip the rail even though its rect and focus capability are unchanged.
- evidence: read
- severity: medium
- size: function
- cause: raw child count used for navigation leaf detection
- confidence: sure

## Throttled navigation traverses the new child order before the layout publishes it
- where: src/focus/navigable.ts:38 (navigableLeaves)
- scenario: Publish a strip showing A, B, C, then reorder B after C while notify throttling holds the update. Before publication, F6 from A uses getChildren's truth order and jumps to C, skipping B in the order still shown. The same traversal mixes published node state and rects with truth membership.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: navigation mixes published and truth child order
- confidence: sure

## One store's navigation policy suppresses the policy of another store
- where: src/focus/resolve.ts:173 (resolveNavigation)
- scenario: A host links two independent workspaces and has A's navigation policy delegate to resolveNavigation on workspace B. B's policy deliberately refuses the move, but its policy is skipped and B returns its geometric answer while A's policy is running.
- evidence: read
- severity: low
- size: function
- cause: global policy recursion guard
- confidence: sure

## Whitespace-only titles suppress the accessible name fallback
- where: src/focus/name.ts:13 (accessibleName)
- scenario: A pane title supplied by a user is a single space. The React pane wrapper receives a blank aria-label and structural announcements use the blank title, even though the pane has a kind and sibling position to identify it.
- evidence: read
- severity: low
- size: line
- cause: raw string length used to decide whether a title is present
- confidence: sure

## The public NavIntent documentation promises traversal between groups
- where: src/focus/types.ts:11 (NavIntent)
- scenario: A host follows the documented document-order behavior and binds next to advance from the last pane in one group to the first pane in the next group. The resolver returns null at the sibling boundary, even though there is a next pane in document order. The resolver's tests explicitly expect sibling traversal.
- evidence: read
- severity: low
- size: line
- cause: public intent documentation describes a wider traversal than implemented
- confidence: sure

## A strategy override can send keyboard focus to an unplaced pane
- where: src/focus/resolve.ts:111 (builtinResolve)
- scenario: A strategy with a capacity limit places A and B and leaves C unplaced. Its directional override chooses C by item order. C still has a visible lifecycle and focus capability, so the resolver accepts it and the keyboard binding moves model focus to C. C has no wrapper or geometry to present focus, while a geometric fallback from A can still reach B.
- evidence: read
- severity: medium
- size: function
- cause: override target validation ignores placement
- confidence: sure

## An unchanged reorder is announced as a move
- where: src/focus/announcer.ts:59 (bindAnnouncer)
- scenario: Focus a pane pinned at position 2, then request a reorder to its current index. The pinned path in reorderInParent emits node.reordered even when fromIndex and toIndex are equal. The announcer says the pane moved to position 2 although it stayed there.
- evidence: read
- severity: low
- size: line
- cause: reorder listener ignores the old index
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 14 findings, files read: 7 -->
