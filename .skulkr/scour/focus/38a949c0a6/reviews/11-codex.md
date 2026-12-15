## Reordering the active tab announces a position change the user cannot see
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: Bind the announcer without geometry as in the README. Focus the explicitly active tab in a two-tab stack, then reorder it past the inactive tab. The announcer says it moved to position 2 of 2 even though it remains the only shown pane, at position 1 of 1.
- evidence: read
- severity: medium
- size: function
- cause: reorder counts lifecycle-visible tabs without consulting strategy visibility
- confidence: sure

## Move announcements count strip panes the layout cannot fit
- where: src/focus/announcer.ts:82 (bindAnnouncer)
- scenario: With the React geometry binding, move a focused pane to the front of a bounded strip using overflowMode 'unplaced'. If the strip can fit only one of its fixed-size panes, the move still announces position 1 of 2. The strip's shownChildren query checks maxItems and collapse but cannot check the viewport, and the move handler discards geometry as soon as that query includes the arriving pane.
- evidence: read
- severity: medium
- size: function
- cause: projected strategy visibility replaces measured visibility
- confidence: sure

## A navigation override can target a pane the geometric search prunes
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: A nested container shrinks to zero width while the geometry source still holds its child's previous positive rect. The built-in walk prunes that branch using the parent's current rect. A navigation policy or strategy returning the child passes validation because it checks only the child's rect and whether ancestors are explicitly unplaced. Focus can land inside the zero-width container instead of falling through to a reachable pane.
- evidence: read
- severity: medium
- size: function
- cause: override validation omits ancestor extent checks
- confidence: sure

## A collapsed rail can receive successor focus even though navigation rejects it
- where: src/focus/successor.ts:45 (isShownSuccessor)
- scenario: In a strip ordered [Editor, Sidebar, Logs], give the empty, focusable Sidebar a collapse policy of 24 pixels. With the React geometry source, the strip marks its rect collapsed and keyboard navigation skips it. Hide or close Editor while focused and succession selects Sidebar ahead of Logs. The strip's shownChildren query includes positive-width rails, which succession treats as sufficient for focus.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/layout/strip/strategy.ts
- size: design
- cause: inconsistent focus eligibility for explicitly collapsed rails
- confidence: sure

## Pending child visibility makes succession skip a container that is open in truth
- where: src/focus/successor.ts:44 (isShownSuccessor)
- scenario: Use a lifecycle dwell and collapse empty containers to zero. Publish a strip with Editor, an empty focusable Sidebar, and Logs, then show Sidebar's first child and hide Editor before the child publishes. Succession runs against truth but the strategy projection calls the published emptiness check. It treats Sidebar as collapsed and focuses Logs even though the Sidebar branch is already open in the state used for this decision.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout-node-adapter.ts, src/collapse.ts
- size: design
- cause: succession projects collapse from stale publication
- confidence: sure

## A pane without a sibling index falls back to a bare kind instead of its ID
- where: src/focus/name.ts:33 (nameIn)
- scenario: In an unthrottled store, call accessibleName for an untitled panel from a node.transitioned listener when moveNode reports transit entering claiming. The old parent has removed the panel from its order, and the move has yet to install the new membership. The helper returns the generic name "panel" even though its documented fallback when it cannot build an ordinal name is the panel's ID.
- evidence: read
- severity: low
- size: line
- cause: missing ordinal falls back to kind
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 7 -->
