## A strategy target outside the active focus scope can swallow an arrow key
- where: src/focus/resolve.ts:181 (builtinResolve)
- scenario: A focus scope shows panes A and B while another view of the same store shows C. A's custom strategy handles Right by choosing C. FocusProvider's scoped geometry returns null for C, but the strategy-target exception accepts that missing rect because another view's layout says C is open. FocusProvider then fails to find C's wrapper and returns. The resolver should reject C for this scope so geometric navigation can reach B.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/react/focus/FocusProvider.tsx
- size: function
- cause: scoped exclusion treated as missing measurement
- confidence: sure

## Sibling and cycle navigation can select a pane whose only rect is too small
- where: src/focus/navigable.ts:49 (hasReachableRect)
- scenario: A rendered strip pane measured below one pixel is resized to a normal width in the store, before the geometry publisher draws the new frame. The tree now says open and the geometry reports that the subpixel rect is stale. F6 or Home can select that pane because the measured path checks only for a non-null rect and withGeometry accepts the tree's open answer. The pane should stay out of measured navigation until it has a usable rect, as it already does for a navigation policy nomination.
- evidence: read
- severity: medium
- size: line
- cause: measured navigation tests rect presence instead of usable extent
- confidence: sure

## Adding a sibling can turn a visually silent reorder into a move announcement
- where: src/focus/announcer.ts:302 (announceReorder)
- scenario: A strip contains focused Editor, a hidden pane, and Notes. In one transaction, reorder Editor past only the hidden pane, then register and show Logs at the end. With no geometry adapter input, the old reachable order is Editor and Notes, and the final reachable order adds Logs. The length difference triggers “Editor moved to position 1 of 3” even though the reorder moved Editor past no reachable pane and the arrival alone accounts for the count change.
- evidence: read
- severity: low
- size: function
- cause: reorder comparison attributes a new sibling to the reorder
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

<!-- done: 3 findings, files read: 8 -->
