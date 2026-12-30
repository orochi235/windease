## A strategy change can resurrect the layout of an earlier installation
- where: src/focus/strategy-visibility.ts:425 (retiredLayout)
- scenario: A headless container draws a custom strategy, switches away, and switches back to the same strategy ID without a headless redraw. The current installation correctly ignores the old note. On the next strategy change, the announcer captures that note as the outgoing layout because its ID matches. It then compares a focused pane's reorder against the earlier installation's strategy and measurements, which can suppress a real position change or announce one that did not happen. The retired layout should belong to the actual outgoing installation.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/focus/announcer.ts
- size: function
- cause: retired lookup matches only the strategy ID
- confidence: sure

## Headless registry changes leave cached drop trials using old nested limits
- where: src/focus/strategy-visibility.ts:370 (recordLayoutSource)
- scenario: A headless floating parent draws a container pane whose child strategy is supplied by the parent's registry. A stack drop onto that pane captures the floating slot and projects nested size limits. Redraw the parent with the same strategy, viewport, state and measurements, but a replacement registry whose child strategy returns different limits. The source validator accepts the replacement note, and the nested lookup has no host or note of its own to invalidate. The same drop plan can reuse the old slot geometry in preview even though a fresh trial or commit measures it with the new limits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the registry read from a headless layout is missing from its trial dependencies
- confidence: likely

## Showing an entry can make the announcer disregard geometry that still marks its branch collapsed
- where: src/focus/revealed.ts:153 (undrawnGeometry)
- scenario: A headless renderer with no registered strategy supplies geometry that marks a dock as placed but collapsed. Show the dock and move the focused editor into a container nested inside the dock in the same synchronous burst while the renderer keeps the dock collapsed. The focus announcer checks the dock as an ancestor of the editor's new parent. The shown-node shortcut treats the dock's geometry as stale solely because it is placed, so the announcer speaks a move into a branch the user cannot enter. With no layout answer and no source date, the explicit collapse should still keep the announcement silent, just as explicit unplacement does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale measurement detection preserves unplacement but drops collapse when geometry is the only authority
- confidence: sure

## A newly opened branch can stay blocked by an old collapsed or undersized box
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A host supplies undated geometry for a dock drawn by an opaque custom renderer. The dock was placed but collapsed, or its box was zero pixels wide. Switch the dock's parent to a known layout that opens the dock, then move a focused editor into a container nested inside it before the geometry updates. The historical tree reports unknown for the dock and the new layout reports open. The comparison only checks old unplacement, so the old box still vetoes the move announcement even though the new layout has established that the dock is open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only unplacement is recognized as a stale refusal when historical visibility is unknown
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
