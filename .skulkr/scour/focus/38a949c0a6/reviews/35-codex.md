## A move into an unplaced pane can receive a visible ordinal
- where: src/focus/announcer.ts:140 (bindAnnouncer)
- scenario: A headless flow host binds its geometry to the announcer. Move the focused pane into a destination with a measured visible sibling while the destination keeps the arriving pane unplaced and reports `isPlaced(arrival) === false`. The cross-parent exception includes the arrival unconditionally and announces it as position 2 of 2. The move should be announced without a visible position.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: arrival grace overrides explicit geometry exclusions
- confidence: sure

## Focused moves and reorders speak from branches narrower than one pixel
- where: src/focus/announcer.ts:47 (shownBranch)
- scenario: A canvas host supplies only `rectOf`, with a nested destination measured at zero width and its children retaining positive layout rectangles. A move or reorder inside that destination is announced as visible because the branch check only reads optional placement and collapse flags. Navigation rejects the same branch based on its measured extent.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: branch announcement ignores measured ancestor extents
- confidence: sure

## Rect-only navigation can enter a page that its host has already withheld
- where: src/focus/navigable.ts:52 (isOpenPane)
- scenario: An attached page host displays page 0, then switches to page 1 with its page command. A canvas surface supplies rectangles from its last paint until repaint and does not implement the optional placement flags. A pane on page 0 still has a positive rectangle, so next, directional fallback, or cycling can select it after the page change. The host can already project that the pane is unplaced, but the measured-rectangle shortcut bypasses that projection for non-stack strategies.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a cached rectangle is treated as current placement outside stacks
- confidence: sure

## Auto-unsplit can leave focus empty when the lifted survivor frees room for a sibling
- where: src/focus/successor.ts:96 (firstLeafDepthFirst)
- scenario: A bounded 100 × 40 shelf contains a 100 × 40 auto-unsplit group and a 60 × 40 focusable sibling. Close the focused editor in the group, leaving a nonfocusable 40 × 40 survivor. The eventual unsplit lets the survivor and sibling fit together. The fallback traversal still lays out the old group in its full slot and prunes the sibling before evaluating it, so the close leaves focus empty despite the sibling being visible in the resulting layout.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: promotion is projected only on the survivor's own ancestor walk
- confidence: sure

## Reorder visibility projections give collapse policies the current order on both sides
- where: src/focus/strategy-visibility.ts:177 (shownChildren)
- scenario: A strip host uses a collapse policy that reads the parent's order through the supplied `getNode` and collapses the empty tool drawer only when it occupies the first slot. Reorder the drawer from second to first ahead of the focused editor. The prior projection already sees the drawer in the first slot and treats it as collapsed, so the announcer sees an unchanged position and count. The editor should be announced at position 1 of 2 after the visible sibling count drops from three.
- evidence: read
- severity: low
- fix: src/collapse.ts
- size: function
- cause: layout item order and collapse policy record view differ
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

<!-- done: 5 findings, files read: 9 -->
