## A newly admitted peer bypasses explicit collapse when a reorder announces position
- where: src/focus/announcer.ts:257 (bindAnnouncer)
- scenario: In a strip with maxItems 2 and order [Editor, Logs, Rail], focus Editor and move Rail to the front. A geometry adapter reports Rail collapsed independently of the strategy, with no rect. Rail appears only in the new projection, so the announcer counts it and reports Editor at position 2 of 2 even though Editor is the only reachable pane. A projection change can excuse a stale measurement, but geometry that explicitly holds the peer collapsed must still exclude it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection difference bypasses all geometry checks
- confidence: sure

## Navigation can select a new registration through the old registration's geometry
- where: src/focus/navigable.ts:114 (isNavigationFocusable)
- scenario: Under notification throttle, replace a visible focusable pane with a new visible focusable pane using the same ID in the same parent before publication catches up. The published tree and geometry still describe the former pane. The ancestry comparison checks IDs alone, so cycling or a navigation policy can select the replacement at the former pane's position. Navigation should wait until the replacement is published.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestry checks IDs without registration identity
- confidence: sure

## Focus succession ignores strategy slot renames during auto-unsplit
- where: src/focus/strategy-visibility.ts:388 (shownChildren)
- scenario: A hosted custom layout displays the child named in its selection state and implements renameChild to transfer that selection when the child is replaced. The selected child is a two-pane auto-unsplit group. Close the focused pane in the group. The focus projection substitutes the survivor in the outer layout's items but only calls depart for the group, so the selection still names the absent group or has been cleared. The projection excludes the survivor and succession skips it, even though the committed slot transfer invokes renameChild and shows the survivor.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: projected slot replacement omits strategy rename
- confidence: sure

## Supplied row strategies are lost when navigation checks a collapsed pane
- where: src/focus/navigable.ts:91 (isOpenPane)
- scenario: A headless client supplies a strip-derived strategy under its own ID in ResolveInput.strategies and supplies plain rectangles without collapse flags. The strategy omits the optional shownChildren hook and has no recorded viewport. Its collapse policy holds one pane at a 12px rail. The supplied strategy builds the navigation row, but the final open-pane test resolves the arrangement without that registry. It treats the measured rail as open, whereas the same strategy registered to a host keeps it out of navigation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback arrangement drops the navigation registry
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 10 -->
