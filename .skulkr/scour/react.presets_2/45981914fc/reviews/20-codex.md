## Zone affordance rendering overwrites strategy-supplied paint depth
- where: src/react/presets/shell/SplitPreview.tsx:100 (presetAffordances)
- scenario: A registered custom strategy places a pane at z=0 and returns a shared handle over it with rect.z=0 and paintDepth=2 so the handle draws above another pane at z=1. Zone recomputes the handle's depth from rect.z and replaces paintDepth with 0, so the overlapping pane covers the handle and takes the pointer hit. The affordance renderer reads an explicit paintDepth in preference to rect.z.
- evidence: read
- severity: medium
- size: function
- cause: depth remapping discards the explicit paint override
- confidence: sure

## Root Zone placement is rejected on mount but silently ignored on update
- where: src/react/presets/zone/Zone.tsx:137 (Zone reconcile callback)
- scenario: Mount a root Zone without placement, then rerender it with placement={{ size: { w: 320 } }}. The prop is accepted by ZoneProps, but reconciliation skips placement because the root has no membership. The same root mounted initially with that prop throws root-placement. The invalid declaration should receive the same validation on either path.
- evidence: read
- severity: low
- size: function
- cause: root placement validation only runs in the node factory
- confidence: sure

## A replaced flow shell loses its keyboard reorder restriction
- where: src/react/presets/shell/PresetShell.tsx:91 (PresetShell)
- scenario: A custom parent using the exported LayoutScope changes a nested flow Zone from an unboxed child to a placed child. The Zone has JSX children in declared order and no user reorder config. PresetShell adds AbsoluteWrapper and replaces the Zone's shell div, but the sibling-reorder registration still points at the detached div because neither the ref object nor the effect dependencies changed. Focus navigation fails to find that binding and defaults to allowing reorder, which the JSX reconciliation can then revert.
- evidence: read
- severity: low
- size: function
- cause: sibling reorder binding tracks ref identity instead of the bound element
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
