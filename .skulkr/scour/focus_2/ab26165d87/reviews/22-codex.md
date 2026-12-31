## The stale-frame projection can reuse the current frame's visibility answers
- where: src/focus/revealed.ts:90 (DrawnView)
- scenario: A measured strip with maxItems 1 shows A and leaves visible sibling B unplaced. Hide A without changing the strip's container record and query B before the next draw, while the geometry still reports it unplaced. DrawnView advertises the truth view kind, so its childrenShowing query and the live query use the same memo key (same parent, current store version and layout inputs). The comparison can read the current answer for both frames, or poison the live query with the previous answer. B should be recognized as newly placed and the stale refusal ignored.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: projected view aliases the truth visibility memo
- confidence: sure

## A mounted root makes descendants look newly shown on every geometry query
- where: src/focus/revealed.ts:151 (drawnBranch)
- scenario: Register a root strip and show its children without calling showNode on the root. The library supports rendering this mounted root. If a host draws a child but the supplied geometry reports a too-small box, querying that child with undrawnGeometry and no intervening change marks its geometry stale because the root fails drawnBranch. A current, too-small box should still exclude the child from announcement positions.
- evidence: read
- severity: medium
- fix: src/focus/revealed.ts
- size: function
- cause: historical visibility omits the mounted-root rule
- confidence: sure

## Reorder comparisons use the new render mode for the previous order
- where: src/focus/revealed.ts:26 (previousArrangement)
- scenario: A placed strip with maxItems 1 has order [A, B, C] and focus on A. In one transaction reorder C before B and set the parent's render hint to flow. The old reachable list was [A] and the new one is [A, C, B], so A's position changes from 1 of 1 to 1 of 3. The baseline uses the current parent's flow hint for both orders and suppresses the announcement because it sees 1 of 3 twice.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts
- size: function
- cause: prior parent record is ignored when restoring arrangement
- confidence: sure

## Outgoing visibility drops the child filters of unmeasured hosts
- where: src/focus/strategy-visibility.ts:697 (captureOutgoingLayouts)
- scenario: Attach an unmeasured ContainerHost for a strip with order [A, B, C], focus on A, and a filter excluding B. Both the built-in strip ID and an alias name the same strip strategy in the host. In one transaction switch from the built-in ID to the alias and reorder B after C. Both layouts' visibility queries admit [A, C]. The outgoing snapshot skips the host because it has no viewport, so the comparison falls back to the built-in strategy without the filter and can falsely announce that A moved to position 1 of 2.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: outgoing capture requires a viewport even for unsized visibility queries
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
