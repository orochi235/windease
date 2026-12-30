## A replacement sibling is read as though it occupied the old order
- where: src/focus/announced-order.ts:74 (reorderedPeers)
- scenario: In a strip with maxItems 2, start with Logs, Editor, Notes and focus Editor. In one transaction move Editor ahead of Logs, unregister Logs, then register and show a new Logs under the same ID at the end. The new Logs falls outside the final capacity, leaving Editor and Notes reachable. Once the departed Logs is excluded from the old order, Editor was first among those peers and is still first. The filter instead inserts the new Logs in the old first slot and produces a spurious "Editor moved to position 1 of 2".
- evidence: read
- severity: low
- fix: src/focus/announcer.ts, src/store/events.ts
- size: design
- cause: historical peers matched by ID alone
- confidence: sure

## A strategy cannot target a newly placed pane if its previous frame left it out
- where: src/focus/navigable.ts:53 (hasReachableRect)
- scenario: A hosted strip with a custom navigate hook grows from maxItems 1 to maxItems 2. The hook returns the newly admitted second pane on Right. The current layout shows it, while the previous geometry still returns null from rectOf, false from isPlaced, and false from isCurrent. The strategy target is refused before the current layout is checked, and the geometric fallback cannot use the missing rectangle either. The same strategy target is accepted for missing geometry when isPlaced is omitted, and an old zero-width rectangle marked stale also passes.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: stale placement vetoes current layout
- confidence: sure

## A policy rejects a pane that the built-in navigation accepts as open
- where: src/focus/resolve.ts:266 (resolveNavigation)
- scenario: In a hosted strip, expand a zero-width pane while the prior frame's rectangle is still marked stale. Built-in next can select the pane from the current layout, as covered by the test for an open pane whose old rectangle is zero-width. A navigationPolicy selecting that same pane for a directional key loses its override because hasNavigableRect reads the old width before canNavigateTo can apply the currency rule. A different pane can win the fallback, or the arrow can do nothing. The README specifies that a stale measurement cannot close a pane the layout now shows.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: raw geometry check bypasses layout currency
- confidence: sure

## A stale measurement makes an unconfirmed destination branch count as open
- where: src/focus/announcer.ts:55 (shownBranch)
- scenario: A headless host's custom strategy has no reported viewport or shownChildren hook. It leaves Dock undrawn, and its geometry source reports Dock as unplaced from the prior arrangement. After an unrelated change marks that measurement stale, move the focused Editor into Dock. The tree has no answer for Dock, but shownBranch passes open to withGeometry, which skips the unplaced report and lets the move announce. With no layout confirming that Dock opened, it should remain withheld. reachableArrivals preserves the distinction between open and unknown for the same geometry source.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: unknown ancestor visibility converted to open
- confidence: sure

## Files read
src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 4 findings, files read: 8 -->
