## A data child’s undefined reorder setting cancels the preset’s reorder default
- where: src/nuts/preset.ts:60 (withTemplate)
- scenario: Set `item: { strategy: 'stack' }` on a dock, call `withReorder(preset, 'handle')`, and build a data child with `config: { reorder: options.reorder }` where the optional setting is unset. The stack template receives `'handle'`, but the child’s own undefined key erases it and its tabs cannot be dragged through the configured handles. The same undefined setting on a mechanics node receives the default.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Template config merges after defaulting and treats undefined as an override.
- confidence: sure

## Reorder defaults disappear from a data child’s drop wrapper
- where: src/nuts/preset.ts:164 (withReorder)
- scenario: A strip declares a container item template and receives a data child that supplies its own `config.drop.wrap: { strategyId: 'stack', config: { headerSize: 24 } }`. After `withReorder(preset, 'handle')`, the child container inherits handle reordering, but a stack it creates on drop has no reorder setting. The identical wrapper declaration on a mechanics node gets the default.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Drop wrapper defaulting runs before data children contribute their container config.
- confidence: sure

## Removing a newly registered pane through a store listener aborts preset loading
- where: src/nuts/preset.ts:339 (presetToStore)
- scenario: Pass a store with a `node.registered` handler that unregisters an optional pane when it arrives. The handler legally removes the pane, then the loader calls `showNode` on its old ID and throws after registering the rest of the tree. The loader should respect the removal and finish initializing the surviving nodes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Later initialization stages act on IDs from the original plan without checking that their registrations survived synchronous observers.
- confidence: sure

## The property summary omits the top layer used by GIMP’s utility windows
- where: src/nuts/preset.ts:381 (presetProperties)
- scenario: The GIMP preset’s toolbox and layers windows use the overlap-scenario `utility` helper, which sets `placement.layer: 'top'` to keep them above the canvas windows. `presetProperties` omits that setting from the displayed summary.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: The placement key list omits layer.
- confidence: sure

## The preset node type accepts container settings on a pane
- where: src/nuts/preset.ts:15 (PresetNode)
- scenario: When changing a nested split into a standalone pane, remove its `strategy` and children but leave `config: { axis: 'x' }` on it. The edited preset still typechecks, then throws whenever the story builds the tree. A pane declaration should reject container-only fields during type checking. Item templates need their own shape because a data child can supply the strategy.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: design
- cause: A single interface makes the strategy and all container fields independently optional.
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 5 findings, files read: 1 -->
