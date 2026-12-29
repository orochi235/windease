## A scroll ref with no mounted element stops a preset from laying out its children
- where: src/react/presets/layout-hooks.ts:18 (presetViewportTarget)
- scenario: A placed Panel passes a stable scrollRef while the optional overflow wrapper is absent, so scrollRef.current is null. The helper selects the ref object, and useDropContainerLayout clears the viewport because that object resolves to no element. The panel shell is mounted and measurable and should provide the viewport until a scrolling element exists.
- evidence: read
- severity: medium
- fix: src/react/container-layout/layout.ts, src/react/container-layout/binding.ts, src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: fallback tests ref identity instead of the bound element
- confidence: sure

## A Panel never records a container declaration if the store already promoted it
- where: src/react/presets/panel/Panel.tsx:129 (Panel)
- scenario: Mount a leaf, promote it with store.ensureContainer, then render it with a container prop and remove that prop while the container is empty. The insertion effect skips prepareContainer because the live capability already exists, and reconcile applies the declared strategy and config without setting declaredContainer. The demotion guard then skips removal. The prior ruling's empty-container demotion exists, but this sequence never reaches it because the declaration was never recorded.
- evidence: read
- severity: medium
- size: line
- cause: declaration tracked only on mount and JSX promotion
- confidence: sure

## An undrawn moved pane overrides authored CSS order in a flow preset
- where: src/react/presets/layout-hooks.ts:45 (usePresetFlowLayout)
- scenario: A flex Panel uses renderImperative and gives two JSX children CSS order values, with no sort, reorder, raise, or pin declarations. Move a visible JSX-owned pane from another container into the first store slot of that Panel. The pane stays owned by its original JSX and renderImperative skips it, but its missing registry entry marks it as an imperative pane here. The apparent mixed order makes the Panel overwrite both local children's CSS order with slot indices even though its rendered children are still all JSX.
- evidence: read
- severity: low
- fix: src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: imperative detection ignores JSX ownership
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

<!-- done: 3 findings, files read: 9 -->
