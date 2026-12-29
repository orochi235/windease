## A stable explicit sort stops enforcing the Zone's declared child order
- where: src/react/presets/sibling-order.ts:83 (useSiblingOrder)
- scenario: Give a strip Zone `config={{ reorder: true }}` and a stable `sort` callback that returns its JSX children in ascending `order`. Drag the first of two unpinned panes to the last slot. The store order changes and stays changed on the host's next render because the callback, observations, member IDs and pin indices still match the cache. README's child-order contract says declarations reconcile on every render, and its drag documentation says an explicit sort replaces the automatic preserve-store-order behavior. Keyboard already treats this same explicit sort as disabling user reorder.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: sort cache omits current unpinned order
- confidence: sure

## A fitted flow Zone keeps its layout slot when its style hides it
- where: src/react/presets/shell/PresetShell.tsx:323 (PresetShell)
- scenario: Put two Zones in a flex row and give the first `viewport={{ w: 600, h: 400 }}`, `fit="contain"`, and conditional `style={{ display: 'none' }}`. The inner Zone disappears, but its fitted frame still participates in the row with its original width or flex basis. The second Zone cannot reclaim the space as it does when the first Zone is hidden with the same style without fitting.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: display is applied to the inner box while the frame owns the slot
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 7 -->
