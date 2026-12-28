## A virtual split preview can paint behind controls below its intended depth
- where: src/react/presets/shell/SplitPreview.tsx:89 (presetPlacedPaint)
- scenario: A destination Zone previews an incoming pane from another Zone, so it draws only the shade at the incoming pane's prospective depth. A custom strategy has an overlapping resident pane at z=0.1, a control at z=0.2, and an incoming placement at z=0.3. All round to 0. The paint allocator gives the control a distinct layer above the resident, but paneDepth returns the resident's layer and the shade paints behind the control. The drawn incoming pane at z=0.3 would paint above that control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: virtual depth lookup skips control layers
- confidence: sure

## Replacing children under the same IDs can leave an explicit Zone sort unapplied
- where: src/react/presets/sibling-order.ts:79 (useSiblingOrder)
- scenario: A Zone has a stable sort callback that orders two imperative children by ID. The store replaces both children in one transaction, unregistering and registering the same IDs in reverse order. The rendered child list changes and the Zone renders again, but the observed JSX entries are still empty and the cached ID-to-pin map is identical. The effect skips the sort, so the replacement children stay in reverse registration order. Newly registered children should be sorted even if they reuse the previous children’s IDs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sort cache keys membership by ID and pin only
- confidence: sure

## A portaled pane supplies a phantom slot to the Zone's geometry and drop resolver
- where: src/react/presets/zone/ZoneShell.tsx:166 (ZoneShell)
- scenario: A placed Zone declares a Panel through a React portal into a positioned popup outside the Zone. The panel reports to the Zone's JSX registry, so the Zone counts it as locally drawn and passes through its strategy rectangle. Focus geometry projects that rectangle relative to the Zone even though the pane is displayed in the popup. During a displaced drop preview, the base-layout hit test also uses that phantom rectangle and can offer a split or stack onto a pane that is absent at the indicated point.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/imperative-children.tsx
- size: function
- cause: JSX registry membership stands in for local DOM presence
- confidence: sure

## A CSS-hidden Zone pane can still be selected as a split target
- where: src/react/presets/zone/ZoneShell.tsx:193 (ZoneShell)
- scenario: A placed Zone uses a responsive class or style={{ display: 'none' }} to hide one Panel's chrome while preserving its store node. The shell retains data-node, and the drop resolver's visibility test checks visibility and aria-hidden only. The Zone supplies a nonzero base-layout rectangle for the hidden pane, so moving over its empty slot can preview a split onto the hidden pane instead of treating the slot as empty.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: base-layout hit-test treats display-none chrome as drawn
- confidence: sure

## The Zone renderer docs promise an absolute box for CSS-flow children
- where: src/react/presets/zone/Zone.tsx:51 (ZoneOptions)
- scenario: In a Zone declared with hints={{ render: 'flow' }}, renderImperative is supported and wraps visible store-only children in ordinary flow boxes with no strategy rectangle. The prop documentation promises an absolute-positioned box at a strategy-computed rectangle, so callers relying on that contract get ordinary grid or flex items instead.
- evidence: read
- severity: low
- fix:
- size: line
- cause: renderer documentation describes only placed mode
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx
<!-- done: 5 findings, files read: 7 -->
