## A rolled-back pane replacement keeps the replacement's natural size
- where: src/container-host/host.ts:125 (setNaturalSize)
- scenario: A content-sized pane measured at 100px is replaced with a new pane under the same ID inside a transaction. The caller reports 180px for the replacement and a later operation throws. The store restores the original pane, but the next layout reads 180px from the host. It should still use the original pane's measurement. The owner recorded here is consulted on committed removal only, and rollback simply invalidates the layout.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/wire.ts
- size: design
- cause: provisional measurement overwrites the committed binding
- confidence: sure

## Changing pointer observation mode loses the resting pointer
- where: src/container-host/dom.ts:438 (observePointer)
- scenario: A binding changes pointer mode from box to panes while a mouse rests over the container. The new observer clears the host pointer and installs listeners on the same element, but it starts with an empty pointer map. The browser sends neither a fresh enter nor a move for the resting mouse, so pointer-responsive layout loses the pointer until the mouse moves. The mode change should re-evaluate the known point with the new hit criterion.
- evidence: read
- severity: low
- fix: src/react/container-layout/layout.ts
- size: function
- cause: observer replacement discards live screen coordinates
- confidence: sure

## A max-content width probe can read the current width during a CSS transition
- where: src/container-host/dom.ts:41 (maxContentWidth)
- scenario: A content-size binding measures a box that wraps at 120px, has an unwrapped width of 260px, and transitions its width with interpolate-size set to allow-keywords. Setting width to max-content starts a transition, so the immediate computed-style read can return the rendered 120px width. The probe restores the old style before the transition can reach 260px. The reported width should be the unwrapped width even when the measured element transitions its size.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: width probe leaves transitions active
- confidence: likely

## A border-to-padding change can leave the scroll clip stale
- where: src/container-host/dom.ts:395 (observeScroll)
- scenario: A 300px border-box scroller changes from a 4px border and 8px padding to a 2px border and 10px padding on each side, with its scroll offset unchanged. Its content and border boxes both keep their sizes, so neither ResizeObserver wakes up. Its client width grows from 292px to 296px before scrollbars, but the host retains the old clip for drawing sticky panes and reporting the visible layout.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: no invalidation for client-size changes independent of observed boxes
- confidence: sure

## Removing the measurement binding can leave a style attribute behind
- where: src/container-host/dom.ts:241 (observeNatural)
- scenario: Bind a measurement element that starts without a style attribute and pass a separate chrome element. The binding creates a style attribute to hold its two custom properties. Teardown removes the properties and leaves the empty attribute, so a rule such as an authored `[style]` selector can continue to match after the binding is gone.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: teardown restores declarations without restoring attribute absence
- confidence: sure

## Split preview placements disappear from their page membership set
- where: src/container-host/outcome-preview.ts:539 (previewLayout)
- scenario: Preview splitting a pane on the shown page of a pager whose inner strategy lays out the new group. The pager reports the group as a member of the shown page. The preview expands its placement into the incumbent and arriving panes, but drops the group's membership entry because the synthetic group has no drawn ID. The host reports both panes' placements and neither pane's page membership.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: page membership remapping omits flattened descendants
- confidence: sure

## Headless preview reads live handles from a different state than resting layout
- where: src/container-host/outcome-preview.ts:653 (readLiveHandles)
- scenario: A headless caller passes explicit state to its first runStrategyForContainer call with a preview. Its strategy uses that state to choose which pane a handle controls. Resting layout would draw the handle with the explicitly supplied state. The preview's live-handle check instead reads persisted or initial state because no prior resting draw has noted the caller's state. It can suppress a valid handle or retain one with different targets from those the caller's resting layout exposes.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: explicit root state is omitted from the live handle check
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 7 findings, files read: 7 -->
