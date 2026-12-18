## A cross-zone split shade can use the paint layer of the wrong pane
- where: src/react/presets/shell/SplitPreview.tsx:19 (presetSplitShade)
- scenario: Drag a pane from another zone onto a visible pane in a zone using the default layout split preview. When the prospective layout contains a rect for the incoming pane but the destination does not render that pane, the shade uses the incoming pane's rect and the onto pane's paint layer. With overlapping depth layers this can leave the incoming half behind a pane it should cover or above one that should cover it. The shade should paint at the prospective incoming pane's depth.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: mixed drawn and full placement maps
- confidence: sure

## A Zone only rejects a root placement on initial registration
- where: src/react/presets/zone/Zone.tsx:139 (Zone)
- scenario: A root Zone first renders without placement and then receives placement={{ size: { w: 320 } }} after a host updates its layout settings. Reconciliation silently ignores the placement because the root has no membership. Rendering the same props on mount throws root-placement. Both paths should give the caller the same result for a root placement declaration.
- evidence: read
- severity: low
- size: line
- cause: root placement validation only runs in the factory
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 6 -->
