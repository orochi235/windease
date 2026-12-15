## A focused pane moved into a withheld slot is counted as visible
- where: src/focus/announcer.ts:82 (bindAnnouncer)
- scenario: Move the focused Editor after the active tab in a stack that keeps its current selection. The stack's visibility query excludes Editor, but the fallback forcibly includes it and announces a position among shown panes. Editor has no position in the shown set until the stack selects it.
- evidence: read
- severity: medium
- size: function
- cause: a negative strategy visibility result is treated as missing information
- confidence: sure

## Move announcements count panes with no usable placement
- where: src/focus/announcer.ts:83 (bindAnnouncer)
- scenario: Move the focused Editor into a strip with a visible-lifecycle sibling held at 0 px by an explicit placement size. The strip's size-independent visibility query returns both IDs, so the announcer says “position 2 of 2” even when the supplied geometry shows that Editor is the only reachable pane. A same-parent reorder uses geometry and excludes the 0 px sibling.
- evidence: read
- severity: medium
- size: function
- cause: a strategy visibility result bypasses measured reachability
- confidence: sure

## A bulk move announces the focused tab as active even when another tab activates
- where: src/focus/announcer.ts:81 (bindAnnouncer)
- scenario: Move tabs A and B in that order into a stack with `show: 'dropped'`, with B focused. The announcer projects B as the activated arrival and says it occupies position 1 of 1. The bulk move activates A, so B never occupies that position.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/move-nodes.ts, src/store/move/move-node.ts
- size: design
- cause: each move event is projected as an independent activating arrival
- confidence: sure

## A withheld child can remove its focusable parent from the tab ring
- where: src/focus/navigable.ts:40 (navigableLeaves)
- scenario: A visible focusable recursive panel has a usable rect and one visible-lifecycle child that its layout explicitly reports as unplaced. The walk treats the panel as a branch, skips the child, and never considers the panel. The same panel is a tab stop when the child is hidden, although its rendered contents and placement are the same in both cases.
- evidence: read
- severity: medium
- size: function
- cause: branch classification precedes the child placement check
- confidence: sure

## A navigation override can send focus into a zero-size branch
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: A host reports a placed ancestor with a 0 px width and a descendant with a positive measured rect, for example a fixed-size child that overflows the closed branch. The geometric search prunes the branch. A navigation policy or strategy returning that same descendant is accepted because override validation only checks ancestor placement flags. Focus moves into the branch the geometry traversal excludes.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: override validation omits the ancestor extent check
- confidence: sure

## Ordinal navigation skips focusable recursive siblings
- where: src/focus/resolve.ts:159 (builtinResolve)
- scenario: A row has a focusable leaf followed by a visible focusable recursive panel with its own visible child. From the leaf, Next and End cannot select the recursive sibling even though its pane has a usable rect and can receive focus. Next can start on that same recursive panel when it has navigable descendants. The sibling contract exposes the panel as a source but cannot reach it as a destination.
- evidence: read
- severity: medium
- size: function
- cause: sibling destinations are filtered by the global leaf ring
- confidence: sure

## Succession drops focus when another visible focusable container has only nonfocusable children
- where: src/focus/successor.ts:63 (firstLeafDepthFirst)
- scenario: Hide the focused standalone pane while the other root is a shown focusable container with a shown nonfocusable child. The global fallback reaches the container, descends into its child, and returns null. The surviving container can take focus, so the store's successor event should select it instead of reporting that nothing remains.
- evidence: read
- severity: medium
- size: function
- cause: fallback only considers a focusable branch when it has no shown children
- confidence: sure

## A reorder announces a position change in a stack that still shows the same sole tab
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: A non-DOM host binds the announcer without geometry, as in the README, and focuses explicitly selected tab A in a two-tab stack. Reorder A after inactive tab B. A remains the only shown tab and its visible ordinal stays 1 of 1, but the announcer counts B from its visible lifecycle and speaks “moved to position 2 of 2”.
- evidence: read
- severity: medium
- size: function
- cause: reorder ignores strategy visibility when no geometry is supplied
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 7 -->
