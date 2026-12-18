## Preset affordances discard a strategy's explicit paint depth
- where: src/react/presets/shell/SplitPreview.tsx:99 (presetAffordances)
- scenario: Register a custom layout with a pane at z=1 and an overlapping click affordance whose rect has z=0 and whose paintDepth is 10. Render it through a Zone with affordances enabled. The handle receives paintDepth 0 and sits behind the pane, so the pane takes the click. The affordance renderer would honor the strategy's explicit layer of 10. The repository's desktop icon-strategy test exercises this same separation between rect depth and explicit control depth.
- evidence: read
- severity: medium
- size: line
- cause: remapping rect depth in place of explicit control depth
- confidence: sure

## Authored zone sizing can clip the overflow an external scroller needs
- where: src/react/presets/zone/ZoneShell.tsx:150 (ZoneShell)
- scenario: Put a strip Zone with overflowMode set to scroll in a fixed-height scroll wrapper, pass the wrapper as scrollRef, and style the Zone with height: '100%'. When the panes extend past the viewport in the positive y direction, the calculated height includes the overflow but the authored height overwrites it. With the shipped zone clipping rule and no leading overflow, the trailing panes are clipped inside the Zone and the external scroller cannot reach them. The rendered scroll extent should cover the panes while layout still uses the measured viewport.
- evidence: read
- severity: medium
- size: function
- cause: authored size overrides generated scroll extent
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 6 -->
