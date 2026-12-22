## A container declared after imperative promotion survives removal of the prop
- where: src/react/presets/panel/Panel.tsx:128 (Panel)
- scenario: Mount a leaf Panel, promote it with store.ensureContainer, then supply a container prop and later remove it while it has zero children. The existing capability bypasses prepareContainer, and the reconcile branch that applies the declaration never marks declaredContainer true. Removing the prop leaves the empty container in the store. The prior D1 fix handles a capability originally created by JSX or its preparation callback, but misses this sequence.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: declaration flag set only on capability creation
- confidence: sure

## Panel reconciles config against the wrong strategy after an imperative strategy swap
- where: src/react/presets/panel/Panel.tsx:141 (Panel)
- scenario: Mount a Panel declaring strip, switch it to floatingStrategy(strip) with store.setStrategy, and write a flat gap imperatively. Keeping the original strategy prop, set config to { inner: { padding: 8 } }. Panel uses the old strip reconciliation rules and leaves gap in the outer bag, where floating no longer forwards it once inner exists. The flat-wrapper rules would carry the live gap into inner. Zone uses the live strategy for this lookup.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: option scope resolved using the last declared strategy
- confidence: sure

## Passing a null scroll element disables a Panel's container layout
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: A caller supplies scrollRef={scrollElement} from a callback ref, with scrollElement initially null or null again after an optional external scroller is removed. ElementInput explicitly permits null. Panel treats null as an external viewport, observes nothing, and leaves its strategy with no viewport even though the panel element is mounted. The equivalent Zone falls back to its own element.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx
- size: line
- cause: undefined-only check for an optional nullable viewport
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
