## Reordering separately portaled panes can leave the store in the old order even when a pane reports
- where: src/react/ParentContext.tsx:225 (useChildRegistry.recordReport)
- scenario: A stateful component inside a flow Zone renders two keyed panes into separate popout elements. Swap their JSX order and change only one pane's title in the same render, with the other pane memoized. The changed pane reports the same shell and order value, the other skips its report, and neither portal moves any DOM. The microtask discards the incomplete pass without requesting a complete one, so childOrder stays in the old order. The documented limitation for a reorder in which no pane renders does not cover this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete portal reports outside a host commit do not request a full pass
- confidence: sure

## Keyboard steps retain an unbounded history of declined controlled placements
- where: src/react/AffordanceHandle.tsx:326 (AffordanceHandle.reportResize)
- scenario: A focused seam controls a Panel through onPlacementChange, and its owner declines proposed changes by retaining its placement. Repeatedly pressing and releasing the resize arrow still hands off a size on each press. The handle merges each report into reportedKeys until focus leaves, even on a seam with no bury action. Since truth stays at the original size, drag-log chaining never prunes the older pending handoffs, so memory and the work to merge later steps grow with every press.
- evidence: read
- severity: low
- fix: src/drag-log.ts
- size: design
- cause: keyboard reports accumulate undo handoffs without a bound
- confidence: sure

## Keyboard pushes against a workspace seam's clamp are lost before throttled publication
- where: src/react/AffordanceHandle.tsx:540 (AffordanceHandle.advanceBury)
- scenario: A Workspace with a hideable sidebar uses a Store with a long notifyMs. Start 32px above the sidebar's minimum and quickly press the resize arrow several times at the default 8px step. Dispatch reaches the minimum in truth, but subsequent key presses still subtract the 32px travel from every 8px push until the view publishes. The seam fails to arm even after the user has pushed past the hide threshold. Workspace pointer drags already track unpublished travel, and the ruling about a container host invalidating synchronously does not apply to Workspace's published arrangement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: workspace keyboard overshoot reads published geometry after truth-based dispatch
- confidence: sure

## Panes suppressed by a shadow slot are still advertised as rendered drop targets
- where: src/react/ParentContext.tsx:339 (useChildRegistry.bind)
- scenario: Inside a placed Zone, a Panel is rendered in a shadow slot's fallback, and a light-DOM child is subsequently assigned to that slot. The fallback panel still has a shell and a store slot, but the browser stops drawing it. The registry uses composed ancestry to decide drawsHere, so the preset continues to pass the fallback panel's placement to drop-intent hit testing even though the panel is no longer drawn. Its own ordering check already excludes that shell using flat-tree containment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rendered-child membership uses composed ancestry instead of flat-tree visibility
- confidence: sure

## A resize key released in another window can block later resize reports
- where: src/react/AffordanceHandle.tsx:944 (AffordanceHandle.onKeyUp)
- scenario: Hold Right on a focused separator to resize it, switch to another application while holding it, and release it there. On a browser that keeps the separator as the document's focused element across window deactivation, its React blur and keyup handlers do not run. Return to the window and press and release Left. The stale Right entry keeps the pressed-key set nonempty, so neither resize is reported to a seam.resized listener saving sizes until element focus finally moves or Right is pressed and released again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: key bookkeeping has no window deactivation cleanup
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
