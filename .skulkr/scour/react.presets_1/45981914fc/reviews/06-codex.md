## A Panel that declares an existing container never takes ownership of its removal
- where: src/react/presets/panel/Panel.tsx:128 (Panel)
- scenario: Mount a leaf Panel, promote it with store.ensureContainer, then pass a container prop to configure that capability. After removing the prop with no children present, the Panel still has the container capability and continues hosting its strategy. The declaration should be removed when the prop goes away, as it is when the Panel itself performed the promotion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: existing-container reconcile never records the declaration
- confidence: sure

## A null scrollRef disables the Panel's own viewport measurement
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: Pass the current scroll element from a React callback ref initialized to null, or clear that element when switching out of an external scroll wrapper. A Panel with a registered strategy receives no viewport observer and skips its own scroll extent path until an element is supplied. With no scroll element, it should measure its own shell as Zone does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undefined-only fallback for a nullable element input
- confidence: sure

## Panel config reconciliation uses the previous declarative strategy after an imperative strategy swap
- where: src/react/presets/panel/Panel.tsx:135 (Panel)
- scenario: Declare a grid Panel, use store.setStrategy to switch it to a registered floating wrapper around grid, and set grid tracks in the flat config through the store. Leave the strategy prop unchanged and change the config prop to include inner.cols. The live floating strategy now reads the nested bag, but the reconcile uses grid's option scope and leaves the tracks outside it. The tracks should move into the active bag and keep affecting the grid.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: option scope is selected from the declaration rather than the live strategy
- confidence: sure

## Panel focus geometry omits children the shell withholds by placement
- where: src/react/presets/panel/PanelShell.tsx:87 (PanelShell)
- scenario: Give a Panel two declared panes and a custom strategy that places just the first, leaving the optional unplaced field unset. The second pane is concealed through layoutInfo.unplaced, but useGeometrySource().isPlaced returns undefined for it because the Panel's geometry publication only reports the strategy's explicit unplaced list and undrawn children. It should report false for the concealed pane, as Zone does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: geometry and rendering use different unplaced lists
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
