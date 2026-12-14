## Automatic raises are announced when focus changes inside a transaction
- where: src/focus/announcer.ts:84 (bindAnnouncer)
- scenario: In a container configured with raise: 'focus', call store.transact(() => store.focusNode(a), 'select') while a is the first of two panes. The automatic raise says that a moved to position 2 of 2, even though the same focus change outside the outer transaction is intentionally silent.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts, src/store/events.ts
- size: function
- cause: automatic raises are identified by the outer transaction label, and nested transactions do not emit begin events
- confidence: sure

## Directional overrides can send focus to a collapsed pane
- where: src/focus/resolve.ts:131 (builtinResolve), src/focus/resolve.ts:206 (resolveNavigation)
- scenario: A strip holds an empty focus-capable panel at a 24 px collapsed extent and geometry reports isCollapsed(panel) as true. A strategy hook or navigation policy returning that panel wins because it has a visible lifecycle and measurable rect. The built-in geometric search skips the same collapsed pane and can reach an open pane further along the row.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: override validation omits the geometry source's collapse state
- confidence: sure

## Closing a pane skips its neighboring group's children
- where: src/focus/successor.ts:96 (chooseSuccessor)
- scenario: A focusable panel P uses strip layout for its direct children, focused editor A and non-focusable group G with one visible editor B. Hide or close A. With the ordinary strip's lack of a shownChildren query, the direct sibling check rejects G and the nested sibling search never runs. Focus goes to P instead of B, even though shown sibling descendants are supposed to precede the parent.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: descendant fallback requires an optional strategy visibility set
- confidence: sure

## Succession can focus a child of a nested group that has never been shown
- where: src/focus/successor.ts:20 (isFocusable), src/focus/successor.ts:60 (firstLeafDepthFirst)
- scenario: Register a visible strip with focused editor A, a nested group G still in its initial mounted state, and editor B shown under G. Close A. The fallback enters G and focuses B even though G has never occupied a slot in the strip. Navigation excludes this subtree and succession should pass over it too. The exception for a never-shown root should still allow its visible descendants.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: the mounted-root exception is applied to parented containers
- confidence: sure

## Succession stops searching when the local candidate is on a withheld tab
- where: src/focus/successor.ts:88 (chooseSuccessor), src/focus/successor.ts:114 (chooseSuccessor)
- scenario: A stack shows tab T, which contains focused editor A and sibling B. The host changes activeId to another tab with a visible editor C and closes A in the same transaction, without a separate focus call. The local search returns B from T. The store checks the full ancestry, rejects B because T is now withheld, and leaves focus null without trying C. The same early return can occur for T itself when T is focusable and has no remaining children.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: local candidates are returned after a partial visibility check and caller rejection has no fallback search
- confidence: sure

## Reorder announcements count collapsed siblings and speak unchanged positions
- where: src/focus/announcer.ts:33 (visibleOrder)
- scenario: A strip contains focused A followed by an empty focusable dock held at 24 px and then open B. The binding reports a rect and isCollapsed(dock) = true. Reorder A across only the dock. The announcement says A moved to position 2 of 3, although the navigable order is still A then B. This should be silent like a reorder across a hidden sibling.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts
- size: function
- cause: position filtering treats a measurable collapsed rail as reachable
- confidence: sure

## Descendants can remain navigable after their parent loses its placement
- where: src/focus/navigable.ts:43 (navigableLeaves)
- scenario: Switch a stack away from a tab containing a nested strip. During geometry publication the old tab's rect can be removed by the parent before the nested binding clears its descendants' old rects. The traversal interprets the missing tab rect as permission to descend and still returns those offscreen panes for arrows or F6. A zero-size tab rect already excludes the same subtree.
- evidence: read
- severity: medium
- fix: src/focus/types.ts
- size: design
- cause: null geometry conflates an unplaced container with one the host does not measure
- confidence: likely

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 7 -->
