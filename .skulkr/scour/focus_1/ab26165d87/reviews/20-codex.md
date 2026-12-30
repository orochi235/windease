## A round trip can announce a position that never changed
- where: src/focus/announcer.ts:223 (bindAnnouncer)
- scenario: Start with a strip ordered [Editor, Notes], maxItems 2, and Editor focused. In one transaction reorder Editor after Notes, set maxItems to 1, move Editor to a second strip, return Editor to index 0, and restore maxItems to 2. The round-trip comparison takes the initial order from the first reorder but applies the maxItems 1 config captured at departure. It speaks position 1 of 2 despite identical starting and ending positions and peer counts.
- evidence: read
- severity: medium
- size: function
- cause: initial order paired with later container settings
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

<!-- done: 1 findings, files read: 8 -->
