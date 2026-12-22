## Sized floating bypasses the pane's resize lock when it has no fixed size
- where: src/tear/float.ts:114 (floatNode)
- scenario: Tear a resize-locked tab with a preferred size and no placement.size out to a desktop, passing the stack body size as usual. The placement patch contains coordinates and a size record, so its permission check passes, and setHints replaces the preferred size despite the resize lock. Giving the same tab a fixed placement.size makes the same operation reject because clearing that key checks the lock. An explicit tear size that changes the pane's size should honor the same permission in both cases.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: resize permission depends on the presence of a placement size key
- confidence: sure

## Moving out of a flowed pager deletes the pane's retained page assignment
- where: src/tear/metadata.ts:18 (floatWrittenKeys)
- scenario: Put a tab on page 2 of an assigned pager, then switch the pager to flowed mode and float or dock the tab into a different container. The flowed float hook leaves placement.page alone, but its static keys still list page. Departure deletes the page assignment even though the current hook did not write it. Moving into a non-paging container should carry the value through, so it is available when the tab returns to an assigned pager.
- evidence: read
- severity: low
- fix: src/layout/page.ts, src/tear/float.ts, src/tear/dock.ts
- size: design
- cause: static cleanup keys include conditional writes
- confidence: likely

## Slot replacement uses the old tear dimensions after the window is resized
- where: src/tear/wrap.ts:29 (wrapSize)
- scenario: Tear out a tab at 300×200, resize the resulting window to 450×300 using a desktop edge, then stack another pane onto it. The edge writes placement.size and leaves the tear hint and its record in place. Normal layout gives the fixed size precedence, while wrapSize reports the old 300×200 hint first. The wrapper's preferred size and replacement float record describe the old dimensions, which can resurface when the fixed size is later cleared. Slot replacement should carry the current size, including a partial fixed-size override.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts
- size: function
- cause: float slot sizing reverses normal placement-size precedence
- confidence: sure

## Float placement can mix two hosts' layout inputs
- where: src/tear/float.ts:140 (floatResidents)
- scenario: Show one container in two views and give the newer view a different strategy registry or leave it unmeasured. Float into the measured view. floatDestinationHost selects its viewport, natural sizes and filter, but floatResidents takes fallback drag from layoutContextOf, which selects the newest focus host. A drag-dependent collapse policy can therefore exclude a resident in the actual view and include it in the row handed to the float hook, or vice versa. All inputs used to construct the row should come from the selected view.
- evidence: read
- severity: low
- fix: src/tear/hosts.ts, src/container-host/wire.ts
- size: design
- cause: host selection is repeated under different rules
- confidence: likely

## A measured tiled host can lose to an unmeasured floating host during wrapper cleanup
- where: src/tear/hosts.ts:158 (floatContext)
- scenario: Attach two ContainerHosts to one parent with local registries. The measured host resolves the parent's strategy to a tiled strategy, while an unmeasured second view resolves the same id to desktop. Stack two children in the tiled view whose placements still carry x and y from a previous desktop parent. floatContext skips the measured host because its strategy has no float hook and hands the unmeasured desktop to wrapDock. The operation deletes the carried coordinates as if desktop had floated those children in this parent. The host chosen to describe the slot must be chosen before testing for a float hook.
- evidence: read
- severity: low
- fix: src/tear/hosts.ts
- size: function
- cause: float capability is filtered before host precedence
- confidence: sure

## Headless desktop wrapping leaves float metadata on the children that become tabs
- where: src/tear/hosts.ts:167 (floatContext)
- scenario: Create a headless parent using the built-in desktop id, register a window with explicit x and y placement, and call stackNodes before its first layout. Desktop positions can be declared directly, so neither a prior floatNode call nor a layout note is required to produce the window. captureSlot copies its coordinates to the new wrapper, but floatContext ignores the resolved built-in desktop strategy without a layout note or lastFloat entry. wrapDock then leaves the original desktop coordinates on the window inside the stack. The same operation with a mounted desktop host gives the coordinates to the wrapper and clears them from the window.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts
- size: function
- cause: float strategy lookup drops the built-in fallback before first layout
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 6 findings, files read: 7 -->
