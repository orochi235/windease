## A reorder followed by a round trip loses the layout settings from before the reorder
- where: src/focus/announcer.ts:232 (bindAnnouncer)
- scenario: In a strip ordered A, Editor, B with Editor focused and no geometry, transact a reorder to Editor, A, B, cap the strip at two items, then move Editor out and back to slot one. The move handler recovers the order before the first reorder but projects it using the cap captured at departure. Both projections put Editor second of two, so the announcement is suppressed even though Editor was second of three in the earlier arrangement.
- evidence: read
- severity: low
- size: function
- cause: historical order and parent settings taken from different operations
- confidence: sure

## A strategy navigation result can focus a pane unplaced in the source host
- where: src/focus/resolve.ts:205 (builtinResolve)
- scenario: Give A and B fixed widths of 100 px in a strip with overflowMode 'unplaced'. Attach a 100 px source host and a 200 px second host. A navigate hook on the source host returns B from A. Call resolveNavigation with the narrow sourceHost and a geometry source that reports A's box and returns null for B. The source host includes B in the hook input but leaves it unplaced. The reachability check accepts B without a rectangle because the second host lays it out. The resolver should reject this hook result for the source host.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/showing.ts
- size: design
- cause: strategy input scoped to source host but result validated across hosts
- confidence: sure

## A placement patch before a move transaction makes an unchanged round trip speak
- where: src/focus/announcer.ts:222 (bindAnnouncer)
- scenario: In a strip ordered Editor, Logs, focus Editor and bind the announcer without geometry. Start with Logs at 0 px, then use patchPlacement to expand Logs to 80 px. In a separate transaction in the same synchronous turn, move Editor out and return it to slot zero. Editor is first of two both when it leaves and when it returns. The pending move compares with the zero-width placement from before the separate patch, so it speaks “moved to … position 1 of 2” for a round trip that left the position and peer count unchanged.
- evidence: read
- severity: low
- size: function
- cause: historical placement map spans unrelated operations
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
