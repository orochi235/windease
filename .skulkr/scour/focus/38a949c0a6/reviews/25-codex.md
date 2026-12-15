## Moving a focused pane into a visible slot can omit its position
- where: src/focus/announcer.ts:119 (bindAnnouncer)
- scenario: A focused pane is moved programmatically from an inactive tab into a measured strip that already contains a visible sibling. The move handler projects the arrival correctly, but the registry can still have no rectangle for the pane when the microtask runs, especially when publication is throttled. The sibling makes the measured branch run, so the announcement omits the position of a pane the destination projection already admits.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: pre-arrival geometry filters post-arrival order
- confidence: sure

## A deferred move announcement can describe a slot inside a withheld tab
- where: src/focus/announcer.ts:106 (bindAnnouncer)
- scenario: Focus an editor inside a group, switch the outer stack to a different tab through its config while model focus is retained, then move the editor between two containers inside that same withheld group. With a headless announcement adapter the destination's local projection yields an ordinal and the move is spoken, while a reorder inside the same withheld branch is silent because it checks the ancestor layouts.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: line
- cause: deferred move checks local siblings without checking ancestor visibility
- confidence: sure

## A throwing geometry source aborts the deferred announcement batch
- where: src/focus/announcer.ts:112 (bindAnnouncer)
- scenario: A custom adapter implements rectOf by reading its platform measurement cache, and that measurement throws while a focused pane is being reparented. The exception escapes the queued microtask and any later moves in that batch are dropped. The synchronous reorder path runs inside the event emitter's error guard, and the deferred move should likewise contain the failure.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: deferred listener guard covers only the final announce call
- confidence: sure

## Rectangle-only navigation can enter a branch withheld by its ancestor
- where: src/focus/navigable.ts:39 (isOpenPane)
- scenario: A headless host supplies rectangles for a nested strip's children in their local layout pass and returns null for the strip wrapper when an outer stack switches tabs. The old tab and its children still have visible lifecycle states. With only the required rectOf method, canNavigateWithin treats the missing wrapper rectangle as benign and never asks the stack which tab is shown because resolveCollapse returns null. Arrow and cycle navigation can select the old tab's descendants.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/strategy-visibility.ts
- size: function
- cause: ancestor layout visibility is consulted only for collapse-policy answers
- confidence: sure

## Directional navigation can use a source's former parent during publication lag
- where: src/focus/resolve.ts:105 (builtinResolve)
- scenario: With notifyMs throttling enabled, move the focused pane to a second container and immediately resolve an arrow from that pane before the move publishes. If the former parent has a navigate hook, the resolver supplies its old sibling list and can accept one of those siblings because only the destination is checked against truth. The next and prev paths refuse the same stale source hierarchy, and the arrow should not apply the former parent's strategy to that source.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: strategy dispatch validates the destination but trusts the source's published ancestry
- confidence: sure

## Focus projection ignores the host's child filter
- where: src/focus/strategy-visibility.ts:133 (shownChildren)
- scenario: Create a ContainerHost for a capacity-limited strip with includeChild excluding one chrome-only child. Store order is editor, excluded child, search, and the strip has maxItems 1. Closing the focused editor projects the excluded child as the sole visible pane and can focus it if it has focus capability, while the actual host excludes it and displays Search. Even an excluded child without focus capability makes the projection miss Search.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: function
- cause: focus registration carries strategy and sizing inputs but omits includeChild
- confidence: sure

## Succession treats panes as shown when the strategy needs a layout pass to answer
- where: src/focus/strategy-visibility.ts:118 (shownChildren)
- scenario: Use a measured columnStrategy host with overflowMode set to unplaced and sized children Editor, Oversize, and Search. Oversize is taller than the viewport and Search fits. On closing Editor, the missing shownChildren hook makes Oversize eligible as the next visible sibling even though column layout still leaves it unplaced. A host using shelf with the same rejection has a visibility hook and skips the unplaced pane.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/focus/successor.ts
- size: function
- cause: unknown projected visibility is interpreted as all children shown even with layout inputs available
- confidence: sure

## A headless stack alias participates in fallback but loses its visibility rule
- where: src/focus/strategy-visibility.ts:116 (shownChildren)
- scenario: Lay out a stack directly with runStrategyForContainer, using the strategy ID tabs and config fallback prev. The store recognizes the alias for fallback. If the active middle tab closes, fallback selects the previous tab, but succession has no visibility projection for tabs and focuses the following sibling first, leaving model focus on a tab the stack withholds.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: line
- cause: alias recognition is used for stack selection but omitted from visibility resolution
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 9 -->
