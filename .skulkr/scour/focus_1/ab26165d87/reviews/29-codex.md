## Reorder announcements can speak for focus outside the host's scope
- where: src/focus/announcer.ts:330 (announceReorder)
- scenario: Bind an announcer with a geometry source that includes an inner group and its sibling but reports the group's focused leaf outside its focus scope. Reordering the group speaks its new ordinal through that host because the reorder checks scope for the group wrapper and never checks the focused leaf. Cross-parent moves already apply the leaf-level scope check.
- evidence: read
- severity: medium
- size: line
- cause: missing focused leaf scope check
- confidence: sure

## A transient hide masks a close in the same transaction
- where: src/focus/announcer.ts:193 (bindAnnouncer)
- scenario: In one transaction, hide the focused Editor, show it, focus it again, then unregister it. Both successor events arrive after commit, when Editor is gone. The handler accepts the first event and says “Editor hidden,” then deduplicates the real close by lifecycle identity. The committed departure should be announced once as “Editor closed.”
- evidence: read
- severity: medium
- size: function
- cause: the first departure event wins over the committed lifecycle
- confidence: sure

## Reorder comparisons use today's render mode for yesterday's layout
- where: src/focus/announcer.ts:344 (announceReorder)
- scenario: A flow container holds Editor, Notes, and Logs in that order. Its configured strip would place only one item, and Editor has focus. In one transaction switch the container to placed rendering and swap Notes and Logs. The actual visible ordinal changes from 1 of 3 to 1 of 1. The comparison gives both orders the placed parent's hints, concludes both positions were 1 of 1, and stays silent. The saved parent record has the old flow hint.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts
- size: function
- cause: the historical parent projection drops the parent record's hints
- confidence: sure

## Tab selection can compute the wrong page beneath a mirrored desktop icon layer
- where: src/focus/arrangement.ts:434 (pageStateFor)
- scenario: Wrap a flowed pager and a pointer-aware custom stack in a desktop with right-hand icon origin and five icons. Give the stack a layout that places two icons per page when its local pointer is in the left half, and one otherwise. With the host pointer near the desktop's right edge, actual icon layout mirrors the pointer and fits two per page. Selecting the third icon computes the page with the unmirrored pointer and writes zero-based page 2 instead of page 1. The desktop displays the fifth icon's page.
- evidence: read
- severity: low
- size: function
- cause: page selection forwards wrapper items but omits the wrapper's pointer transform
- confidence: sure

## Cycling with stale measurements can borrow the other host's layout
- where: src/focus/resolve.ts:126 (cyclePlacements)
- scenario: Two measured hosts draw the same container with the same strategy ID. The host handling F6 arranges three panes A, B, C from left to right while the other host draws them A, C, B. After a reorder invalidates the measured positions, call resolveNavigation from A with the first host's identity in sourceHost. The cycle fallback ignores that identity, projects the default host's placements, and selects C if the second host is the default. The first host's projected order would select B.
- evidence: read
- severity: medium
- size: function
- cause: the cycle fallback drops the source host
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

<!-- done: 5 findings, files read: 8 -->
