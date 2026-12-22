## Panel reconciles config against the last declared strategy after an imperative strategy swap
- where: src/react/presets/panel/Panel.tsx:140 (Panel)
- scenario: Mount a recursive Panel declaring strip with config `{inner: {gap: 8}}`. Change its strategy through the store to a pager wrapping grid, then write `{inner: {gap: 8, tracks: {cols: [100, 200]}}}` through the store. Remove the config prop while keeping the original strategy prop. The unchanged strategy declaration leaves the pager installed, but config reconciliation uses strip's option scope and lifts the live tracks out of `inner`. The pager should retain its nested tracks, as the equivalent Zone path does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: stale strategy used to select the config reconciliation scope
- confidence: sure

## A null scroll element disables the Panel's viewport measurement
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: Render a recursive strip Panel with `scrollRef={scrolling ? scrollElement : null}`. Turning scrolling off passes the supported null value, but the Panel measures null instead of its own box. The layout host clears its viewport and loses its placements until a scroll element returns. Zone falls back to measuring its own shell for the same value.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: viewport fallback checks only undefined
- confidence: sure

## Panel hides omitted panes without excluding them from focus navigation
- where: src/react/presets/panel/PanelShell.tsx:87 (PanelShell)
- scenario: Give a recursive Panel a custom placed strategy that returns a rect for the first of two visible JSX children and omits the second, using the optional `unplaced` field's default. The shell explicitly treats the omitted child as withheld through `presetUnplaced`, but focus geometry publishes only the raw strategy exclusions and undrawn store children. The omitted JSX child remains eligible in the focus source even though the shell hides it. Zone publishes the supplemented exclusions.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: geometry publication skips the preset's unplaced calculation
- confidence: likely

## The rehome prop documentation says empty destinations are ignored
- where: src/react/presets/props.ts:23 (CommonBindingProps)
- scenario: Unmount a Panel with a store-owned child and `rehome` pointing to an empty Zone. The child moves to the empty Zone. The prop documentation says a destination that holds no children is ignored, but eligibility actually requires a destination with container capability, which includes empty Zones.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: documentation confuses child count with container capability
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
