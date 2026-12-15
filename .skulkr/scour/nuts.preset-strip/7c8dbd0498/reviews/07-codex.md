## Competing numeric pins silently restore a different slot
- where: src/nuts/preset.ts:267 (presetToStore)
- scenario: A preset for a three-pane strip declares both its toolbar and inspector at pinned index 0, for example by appending a data pane with the same numeric pin as a mechanics pane. Each pin passes the bounds check. The first holds slot 0 and the second is silently pinned in slot 1 by the store's runtime displacement rule. A preset cannot restore both saved slots and should reject the conflicting declaration before registering any nodes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric pin preflight checks bounds without checking sibling slot collisions
- confidence: sure

## An unset reorder override disables dragging only on drop-created wrappers
- where: src/nuts/preset.ts:149 (withReorder)
- scenario: A split preset builds both a stack's config and its drop wrapper's config from options with an optional reorder value, producing an own reorder key with value undefined when the option is omitted. Calling withReorder(preset, 'handle') enables reorder for the initial stack but leaves it unset for the wrapper. After a split the wrapper's tabs lack the same handle-driven reorder behavior.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the wrapper checks key presence while existing containers check the value
- confidence: sure

## Leaf presets accept container-only options that fail during loading
- where: src/nuts/preset.ts:15 (PresetNode)
- scenario: A consumer gives a child pane allowsPinning: false to keep it from being pinned, or leaves that property in a shared template when using it for a leaf. The declaration typechecks, then presetTree throws during story or scenario startup. The preset node type should require a strategy when declaring container-only options so callers find the invalid combination when authoring the fixture.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a single node interface makes container options independent of the container capability
- confidence: sure

## Reorder defaults skip containers supplied by a mechanics item template
- where: src/nuts/preset.ts:159 (withReorder)
- scenario: A desktop preset uses item: { strategy: 'stack' } on its strip to make each data-supplied dock window a tab group and supplies the tabs under those groups through data.children. withReorder(preset, 'handle') enables reordering on the strip but every instantiated stack lacks config.reorder, so its tab grips cannot reorder tabs. The mechanics template supplies each group's strategy and should supply the same default reorder setting while honoring per-group overrides.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the mechanics traversal visits explicit children but never visits item templates
- confidence: sure

## Initial focus can land on a tab the preset withholds
- where: src/nuts/preset.ts:317 (presetToStore)
- scenario: A two-tab stack declares activeId: 'editor' and initialFocus: 'terminal'. Both leaves pass the lifecycle visibility check. The store focuses terminal while the stack only places editor, leaving editor outside the default roving tab stop and terminal without a placed pane. Loading should either show the requested focus target or reject the conflicting initial selection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: initial focus validation checks lifecycle visibility without checking strategy selection
- confidence: sure

## Properties counts panes whose declared locks are discarded
- where: src/nuts/preset.ts:420 (presetProperties)
- scenario: A preset shares a lock: { accept: true } setting between a group and a pane. The group refuses drops, but the pane's unsupported lock axis is dropped by createNode. The Properties view says two nodes are locked even though the loaded tree contains only one locked node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the summary counts raw lock values without resolving supported axes
- confidence: sure

## Properties omits strip aspect and rotation hints
- where: src/nuts/preset.ts:353 (presetProperties)
- scenario: A strip fixture sets crossAlign: 'center' and gives its photo panes hints.aspect or hints.turn to exercise shaped cross-axis placement or rotated footprints. Properties reports crossAlign but omits both node hints that make the behavior observable, despite describing what the preset exercises.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the reported hint list omits both shape hints
- confidence: sure

<!-- src/nuts/strip-scenarios.ts is absent from the working tree and frozen commit 061ccebb2d82e574e711767a220c25326c2011ed. -->

## Files read

src/nuts/preset.ts

<!-- done: 7 findings, files read: 1 -->
