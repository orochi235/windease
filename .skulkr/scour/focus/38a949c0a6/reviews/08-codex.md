## Navigation overrides can select a pane the host reports as collapsed
- where: src/focus/resolve.ts:131 (builtinResolve), src/focus/resolve.ts:206 (resolveNavigation)
- scenario: A host reports a held sidebar with a positive cached rectangle and isCollapsed(sidebar) === true, as the React geometry binding can do. A navigation policy or strategy selecting the sidebar sends focus there. The same sidebar is excluded by the built-in geometric and cycle searches. Override targets should respect the host's collapse report.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/resolve.ts
- size: function
- cause: override validation checks rectangle size alone
- confidence: sure

## Focus names look up children of an empty-string parent among roots
- where: src/focus/name.ts:26 (nameIn)
- scenario: Register a root with asNodeId('') and a visible untitled panel under it. accessibleName and announcementName return "panel" even though the panel has a sibling index and should be named "panel 1". The public ID factory accepts this string and the store recognizes it as a parent ID.
- evidence: read
- severity: low
- fix: src/focus/name.ts
- size: line
- cause: parent ID truthiness check
- confidence: sure

## Navigation mishandles empty-string node IDs
- where: src/focus/resolve.ts:106 (builtinResolve), src/focus/resolve.ts:151 (builtinResolve), src/focus/resolve.ts:206 (resolveNavigation)
- scenario: Under a root created with asNodeId(''), arrows skip that container's strategy hook even if it explicitly refuses an arrow. Separately, an endpoint pane with ID asNodeId('') is skipped by Home or End, and a policy returning that ID bypasses validity checks even when the pane is hidden or absent. ID presence should be tested independently of its string contents.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: function
- cause: node ID truthiness checks
- confidence: sure

## Succession skips descendants of nearby groups in ordinary layouts
- where: src/focus/successor.ts:96 (chooseSuccessor)
- scenario: A root strip holds a focused panel and a nonfocusable sibling group containing a visible panel. Another root, registered first, contains a visible panel. Hide the focused panel. The strip has no shownChildren hook, so the nearby group's descendant is skipped and the final root scan focuses the other root. The local sibling-descendant step should consider the group before leaving the strip.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: descendant search gated on optional visibility set
- confidence: sure

## A focus-driven raise is spoken when focus changes inside a transaction
- where: src/focus/announcer.ts:84 (bindAnnouncer)
- scenario: With raise: 'focus' on a desktop, focus a pane that will rise by calling store.transact(() => store.focusNode(pane), 'activate'). The focus change presents the pane, and the announcer also speaks a reorder. Calling focusNode outside the outer transaction suppresses that announcement. The store only emits begin and end for the outermost transaction, so the announcer never sees the inner raise label.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/events.ts, src/focus/announcer.ts
- size: function
- cause: reorder origin inferred from outer transaction label
- confidence: sure

## Reorder announcements count collapsed siblings that retain a rectangle
- where: src/focus/announcer.ts:30 (visibleOrder)
- scenario: A strip contains focused Editor, a sidebar held collapsed at 24 px, and Preview. With geometry reporting the sidebar's rect and isCollapsed(sidebar) === true, moving Editor just past the sidebar announces "position 2 of 3". Editor is still first among the two open panes. The same operation is silent when the sidebar is withheld at zero size.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: visible order ignores collapse metadata
- confidence: sure

## Next and previous cannot leave a focused recursive pane for its siblings
- where: src/focus/resolve.ts:140 (builtinResolve)
- scenario: A strip holds a focusable recursive panel followed by a focusable leaf panel. Focus the recursive panel using store.focusNode and request next. The resolver returns null because it searches for the source in an already leaf-filtered list. The following leaf is a valid sibling target, and last can already reach it from the same source.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: source position taken from filtered target list
- confidence: sure

## Focus succession can land on a dock collapsed to zero
- where: src/focus/successor.ts:88 (chooseSuccessor), src/focus/successor.ts:36 (isShownSuccessor)
- scenario: With collapse() and a strip ordered Editor, empty focusable dock, Preview, close the focused Editor. The dock wins as the next lifecycle-visible sibling and passes the final shown check because strip has no shownChildren hook. Focus moves to a pane with zero extent instead of continuing to the open Preview.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: successor eligibility omits zero-extent collapse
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
