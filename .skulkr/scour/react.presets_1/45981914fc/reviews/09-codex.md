## Panel reconciles config against the declared strategy after an imperative strategy switch
- where: src/react/presets/panel/Panel.tsx:140 (Panel)
- scenario: Apply the supported sequence from the Zone regression in src/react/presets-declarative.test.tsx to a recursive Panel. Start with a strip and declared config `{ inner: { gap: 8 } }`, switch the store to a registered pager, give it live config `{ inner: { gap: 8, tracks: [100, 200] } }`, and remove the declared config while leaving the strategy prop at strip. The live strategy remains the pager, but the config reconcile uses strip's option scope and can move the live tracks out of the pager's inner bag. The pager should keep reading those tracks.
- evidence: read
- severity: medium
- size: line
- cause: stale strategy used to resolve config scope
- confidence: sure

## Removing a declaration from a store-promoted Panel leaves the container installed
- where: src/react/presets/panel/Panel.tsx:146 (Panel)
- scenario: Follow the tested store-promotion path in src/react/presets-declarative.test.tsx. Mount a leaf Panel, call `ensureContainer` with strip, then declare a grid container and let JSX adopt it. Remove the container prop while it is empty. The Panel remains a grid container because adoption took the live-container branch and never set the declaration flag. The maintainer's demotion rule calls for removing the empty container after the prop goes away, and this path differs from a Panel that had its container prop at mount.
- evidence: read
- severity: medium
- size: line
- cause: adoption skips declaration bookkeeping
- confidence: sure

## Passing a null scroll element stops a Panel from measuring its own viewport
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: Pass a callback-ref state value of type `Element | null` to `scrollRef` and conditionally remove the external scroller while leaving the Panel mounted. When the callback sets the value to null, the Panel still treats it as an external viewport. The layout hook clears its viewport and stops placing children, and the Panel omits its own scroll extent. With no external element the Panel should measure its shell, as it does with an omitted prop and as Zone does with null.
- evidence: read
- severity: medium
- size: line
- cause: undefined-only check on a nullable element input
- confidence: sure

## The rehome prop documentation says an empty destination is ignored
- where: src/react/presets/props.ts:25 (CommonBindingProps.rehome)
- scenario: Unmount a container Panel with a store-owned child while its rehome target is a live empty Zone. The prop documentation says a target that holds no children is ignored, but teardown moves the child into the empty Zone. This is a valid destination because it has the container capability. The documentation should name the missing capability as the condition.
- evidence: read
- severity: low
- size: line
- cause: documentation conflates capacity with occupancy
- confidence: sure

## Files read

src/react/presets/defined.ts
src/react/presets/drop-bag.ts
src/react/presets/index.ts
src/react/presets/layout-hooks.ts
src/react/presets/panel/Panel.tsx
src/react/presets/panel/PanelShell.tsx
src/react/presets/props.ts
src/react/presets/reconcile.ts
src/react/presets/shell/AbsoluteWrapper.tsx

<!-- done: 4 findings, files read: 9 -->
