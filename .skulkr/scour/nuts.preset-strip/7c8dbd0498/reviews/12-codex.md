## Reorder defaults skip containers declared by content children
- where: src/nuts/preset.ts:161 (withReorder)
- scenario: Apply `withReorder(preset, 'handle')` to a strip workspace that supplies a nested strip through `data.children`. A strip written under `mechanics.children` gets draggable panes, but the equivalent data-supplied strip does not. A data child inheriting a stack template also loses the wrapper default if it supplies its own `config.drop.wrap` without a reorder setting. Resolve the child and its template before applying defaults, preserving the child's explicit `reorder: false`.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: traversal skips data children
- confidence: sure

## A registration listener can redirect a preset pin into an existing container
- where: src/nuts/preset.ts:325 (presetToStore)
- scenario: Load a preset into an existing store whose `node.registered` listener routes an arriving panel to an existing strip with two children. If the preset declared that panel pinned at slot 0 in its original parent, the later pin pass looks up its new parent and force-reorders and pins it at slot 0 there. The slot was validated only against the preset parent. A listener that closes the panel instead leaves the later pin or show pass throwing after the rest of the preset has registered. The store permits synchronous registration listeners to move or remove arrivals, as exercised by the subtree graft tests.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: later passes assume registered identities and memberships survived callbacks
- confidence: sure

## Initial focus can select a tab the preset never shows
- where: src/nuts/preset.ts:278 (presetToStore)
- scenario: Load a stack with tabs A and B, `activeId: 'a'`, and `data.initialFocus: 'b'`. B and its ancestors pass the lifecycle check, and the final `focusNode` sets the store's focus to B without activating it. The stack still lays out only A, so the requested initial focus has no rendered pane to receive it. The same contradiction occurs when an ancestor strip's `zoom` withholds the focused branch.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: initial focus validates lifecycle but ignores strategy visibility
- confidence: sure

## The properties panel omits the Mac OS 9 preset's icons and top-layer window
- where: src/nuts/preset.ts:381 (presetProperties)
- scenario: Read the properties of the existing Mac OS 9 preset. Its hard drive and trash use `placement.icon` to enter the desktop's icon layout and the Application Switcher uses `placement.layer: 'top'` to paint above other windows. The property rows omit both behaviors even though they appear in the merged tree and affect the rendered desktop.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: line
- cause: placement summary allowlist omits desktop keys
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 4 findings, files read: 1 -->
