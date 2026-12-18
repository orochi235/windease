## CSS flow raises cannot raise a preset whose shell uses display: contents
- where: src/react/presets/shell/PresetShell.tsx:310 (PresetShell)
- scenario: In a flow Zone with click raising, style a Panel shell with `display: contents` as supported for a grip in README.md, and let the Panel's content overlap a sibling. Clicking the Panel updates its store rank, but the assigned position and z-index are on its boxless shell, so the content can remain behind the sibling. The raised content should paint above the sibling without moving its flow slot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: paint depth assigned to a boxless shell
- confidence: sure

## Adding a placement prop to a mounted root Zone silently drops it
- where: src/react/presets/zone/Zone.tsx:138 (Zone)
- scenario: Mount a root Zone without placement, then rerender the same Zone with `placement={{ x: 30 }}`. The props type accepts both renders. Reconciliation skips placement because the node has no membership, while mounting the identical final props throws the preset's `root-placement` error. The same invalid declaration should receive the same diagnostic on update.
- evidence: read
- severity: low
- fix:
- size: function
- cause: root placement validation only runs in the factory
- confidence: sure

## Moving a JSX pane leaves a visible and focusable copy in its former Zone
- where: src/react/presets/shell/PresetShell.tsx:187 (PresetShell)
- scenario: Reuse the moved-pane case in `src/react/presets-declarative.test.tsx`: render a Panel with a button inside a placed source Zone, and call `store.moveNode(child, target)` while leaving the JSX mounted. The source scope no longer owns the placement, so the shell has neither a rect nor a withheld flag. The preserved placement wrapper falls back to `display: contents`, exposing the button in the old Zone even though focus geometry omits the pane and the destination owns it. Keep the subtree mounted but conceal it while its former layout scope cannot place it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement ownership gates rect lookup but never conceals stale chrome
- confidence: sure

## Files read
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx
<!-- done: 3 findings, files read: 6 -->
