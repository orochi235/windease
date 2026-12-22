## Panel reconciles options using a strategy that the store has replaced
- where: src/react/presets/panel/Panel.tsx:140 (Panel)
- scenario: A Panel declares a registered pageStrategy(gridStrategy) with config { inner: { cols: 2 } }. A grid seam writes inner.tracks, then the host calls store.setStrategy to switch the panel to a registered desktopStrategy(gridStrategy) and renders a flat config { cols: 3 } while leaving the declared strategyId unchanged. The store keeps the imperative strategy, but Panel passes the previous page strategy's nested reconciliation mode. The stored inner.tracks stay nested instead of moving to the flat scope, and the leftover inner bag takes precedence over the new flat grid options in the desktop wrapper.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: option scope follows last declaration instead of live strategy
- confidence: sure

## A null scroll element disables a Panel's layout
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: A recursive Panel switches between an external scroll wrapper and its own box. Pass the external element through a callback ref, so scrollRef is null while the wrapper is absent. The documented scrollRef prop uses ElementInput, which accepts null, and both Zone and Container fall back to their own box for that value. Panel gives the layout host null as its viewport and clears any previous measurement. The children lose their strategy placements even though the panel's own box still exists.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: viewport fallback checks only undefined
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

<!-- done: 2 findings, files read: 9 -->
