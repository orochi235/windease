## Width-only changes to descendant styles leave max-content measurements stale
- where: src/container-host/dom.ts:158 (observeNatural)
- scenario: A content-width pane's inner element is constrained to its current layout width. A descendant single-line label switches class to use wider letter spacing, leaving the constrained box's width and height unchanged. Its unwrapped width grows, but the content observer ignores attribute changes and the ResizeObserver sees no size change, so the pane retains its previous natural width.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: intrinsic-width observation omits descendant attributes
- confidence: sure

## A stationary pointer keeps its old layout position when the container resizes
- where: src/container-host/dom.ts:203 (observePointer)
- scenario: Hover a pointer-following strategy inside a centered layout, then resize the window so the layout element shifts under the cursor while the pointer remains inside it. The viewport observer can trigger a layout run, but pointer reprojection only listens for pointer moves, scroll, and ancestor class or style mutations, so the strategy receives coordinates relative to the old origin.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: geometry changes do not refresh the observed pointer
- confidence: sure

## Destroying a source host leaves its last measurement in another host's cached drop preview
- where: src/container-host/host.ts:324 (ContainerHost.destroy)
- scenario: A target previews inserting a content-sized pane and gets its measured width from the mounted source host. Destroy the source host while keeping the pane and preview in the store, such as when a headless binding unmounts that surface. The source clears its natural sizes without emitting the change that a null measurement normally sends to peer hosts. The target keeps using the removed measurement until an unrelated layout change.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: teardown bypasses natural-size invalidation
- confidence: sure

## A preview keeps the old geometry of a pane that would be promoted by unsplit
- where: src/container-host/wire.ts:41 (wire)
- scenario: Preview moving one child of a two-pane auto-unsplit group into its grandparent. The preview shows the other pane in the group's slot. Update that survivor's preferred size in a strip that uses it. The survivor is neither the drag source nor a direct child of the host, and its new record leaves the source's ancestor references unchanged, so the preview stays cached at the old size.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/container-host/compute.ts
- size: function
- cause: preview dependency tracking omits the promoted survivor
- confidence: sure

## Measuring max-content width drops an inline width's CSS priority
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: A DOM binding sets its measurement element's inline width with `style.setProperty('width', '100%', 'important')` to override a stylesheet width. The first max-content measurement temporarily replaces the declaration, then restores only its value. The stylesheet can now win and change the element's real width and wrapping permanently.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: line
- cause: temporary style write restores the width without its priority
- confidence: sure

## A child filter can leave focused panes in the wrong layout
- where: src/container-host/wire.ts:140 (wire)
- scenario: Construct a host with an includeChild callback that shows only the focused child, then focus another child in the same container with raise disabled. The focus transitions leave the parent container reference unchanged and the host's transition listener ignores them. Subsequent reads keep laying out the previously focused child even after the store notification.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: cache invalidation ignores focus changes used by child filters
- confidence: sure

## A seam drag can commit geometry calculated for the previous strategy config
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: Drag a horizontal strip's neighbor seam so the host prepares two width patches. A transaction.begin listener changes the same strip to a vertical axis. The callback passes isCurrent because the strategy ID and implementation are unchanged, then writes the old horizontal sizes. Switching away from the strip and back in the same listener also passes the check, allowing the old gesture to change a newly installed strategy.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: gesture commit checks strategy identity but omits configuration and installation
- confidence: sure

## A desktop raise keeps writing old cascade positions after a strategy swap
- where: src/container-host/strategy-calls.ts:95 (holdRaisedPlacement)
- scenario: Raise an implicitly positioned desktop window so several windows need holding coordinates. On the first placement change, a store listener switches the parent to a different strategy without changing its child order. The raise handler continues writing desktop coordinates to the other panes because its only parent guard compares childOrder. A floating strategy's state write can likewise land on a replacement strategy.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: raise preservation guards order only
- confidence: sure

## A preview into an ancestor ignores changes to the source's intervening groups
- where: src/container-host/state.ts:165 (previewDepartureAncestors)
- scenario: A group with autoUnsplit has three children. Preview dropping the first child into the group's parent. While the preview is held, move the second child to a different container, leaving the group with two. The pending drop would now promote the third child into the group's slot, but the host keeps the old preview because its ancestor dependency list discarded the intervening group and neither endpoint of the second move is the preview target.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: dependency slice omits the source's ancestors below the destination
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 9 findings, files read: 10 -->
