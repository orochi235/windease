## A focused pane's round trip can announce a visibility change that happened before it left
- where: src/focus/announcer.ts:221 (bindAnnouncer)
- scenario: In a measured horizontal strip, give Rail a fixed width of 0 before the focused Editor. Patch Rail's width to 80 in a standalone call. In the same synchronous burst, transact a move of Editor to another root and back to its original slot. The move origin starts after the width change, but the old-order projection applies the burst's saved zero-width placement. It compares position 1 of 1 with position 2 of 2 and announces a move. Editor was already 2 of 2 before it left, so this round trip should be silent.
- evidence: read
- severity: medium
- size: function
- cause: burst-wide placement history overrides the move origin
- confidence: sure

## Move and reorder announcements count peers outside the host's focus scope
- where: src/focus/announced-order.ts:55 (reachableArrivals)
- scenario: A headless host gives two dock residents usable boxes and reports the first resident outside its current focus scope via GeometrySource.isInFocusScope. Move the focused Editor to the end of that dock. The announcement counts the excluded resident and says position 3 of 3, while cycling with the same source can reach only the second resident and Editor. The geometry path in projectPeers also counts the excluded resident when announcing reorders.
- evidence: read
- severity: medium
- size: function
- cause: announcement reachability ignores the host's scope flag
- confidence: sure

## Cycling can change order after a manual raise that leaves boxes in place
- where: src/focus/resolve.ts:129 (cycleOrder)
- scenario: A headless floating container has A, B, and C at fixed left-to-right positions and no automatic raise configured. Call store.raise(B) and have GeometrySource.isCurrent report its prior frame stale until the host redraws. The raise changes child order to A, C, B while preserving the positions. During that gap, cycleNext from A returns C. Before the raise and after the redraw it returns B. Changing paint order alone should preserve the cycle order.
- evidence: read
- severity: medium
- size: design
- cause: stale-frame fallback recognizes configured raises only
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
