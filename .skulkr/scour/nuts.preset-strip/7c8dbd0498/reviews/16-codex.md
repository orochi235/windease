## Initial focus can land on a pane withheld by a zoomed strip
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: Load a strip with children editor and preview, config { zoom: 'preview' }, and initialFocus 'editor'. Validation accepts editor and the store focuses it because its lifecycle is visible. Strip layout withholds editor while preview occupies the strip. The initial focus check should reject editor as it does for the same arrangement in a stack.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: initial visibility check only handles stacks
- confidence: sure

## A registration listener can leave a partially loaded preset and make the load throw
- where: src/nuts/preset.ts:451 (presetToStore)
- scenario: Supply a store with a node.registered listener that adds a default toolbar with id toolbar when a preset's dock is registered. If the preset also declares a toolbar, all ids pass preflight, the listener adds its toolbar, and the later store.registerNode throws DuplicateNodeError. The dock, the listener's toolbar and any earlier preset children have already committed. A failed preset load should leave the store intact, and listeners should see the completed initial tree.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, src/nuts/preset.test.ts
- size: function
- cause: registration, pinning and visibility use separate commits
- confidence: sure

## The stack selection check rejects visible panes in a flow container
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: A container declares strategy 'stack', hints { render: 'flow' }, children tab-a and tab-b, and activeId 'tab-a'. Request initialFocus 'tab-b'. Both children render in flow, but the preset throws that tab-b is behind tab-a. Stack selection should constrain initial focus only when the stack actually lays out its children.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: line
- cause: strategy id check ignores flow rendering
- confidence: sure

## Declarative preset rendering silently resolves pin declarations rejected by the store loader
- where: src/nuts/preset.ts:326 (presetPinnedOrder)
- scenario: Give two tabs placement { pinned: 0 }. The imperative preset loader throws pin-slot-conflict, while the declarative preset computes two different slots from presetPinnedOrder and renders both tabs pinned without reporting the conflict. An out-of-range numeric pin likewise turns into a pin at the child's current position in the declarative path. Both paths should validate the same declared slots.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: separate pin validation and order projection
- confidence: sure

## Reorder defaults stop at the first level of split-drop wrappers
- where: src/nuts/preset.ts:179 (withReorder)
- scenario: A strip's split drop creates a strip wrapper, and that wrapper's config also enables split drops with a stack wrapper. After withReorder(preset, 'handle'), the first generated wrapper gets handle dragging, but a subsequent split in it creates a stack whose config still omits reorder. The same default should reach both wrappers when neither sets its own mode.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: function
- cause: wrapper config is rewritten only one level deep
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 5 findings, files read: 1 -->
