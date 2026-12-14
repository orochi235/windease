## A duplicate ID leaves part of a preset installed in the supplied store
- where: src/nuts/preset.ts:193 (presetToStore)
- scenario: Load a preset with a fresh root and a child whose ID is already used in the supplied store. The root is registered and shown before the child registration throws. A second attempt after resolving the child collision now throws on the leftover root. Two declarations with the same ID inside a preset can likewise fail after installation has started.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision checks interleaved with registration
- confidence: sure

## A preset cannot initialize a pane as hidden and protect it from later hide operations
- where: src/nuts/preset.ts:220 (presetToStore)
- scenario: Save a sidebar as `hidden: true` with `lock: { hide: true }`. Loading the preset installs the lock, registers and shows the sidebar, then throws when calling `hideNode`. The declared initial state is never reached, and an existing destination store retains the visible sidebar.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hide lock applied before initial lifecycle state
- confidence: sure

## A leaf with declared children causes a partial preset installation
- where: src/nuts/preset.ts:159 (presetTree)
- scenario: While editing a nested preset, remove a parent's strategy but leave its existing mechanics children in place. The merge accepts the tree, even though it rejects the equivalent data-added children. The store builder registers the parent as a leaf and only discovers the invalid relationship when the first child is registered, after writing the parent and any earlier nodes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: parent capability validation covers only data-added children
- confidence: sure

## A data child reusing its parent ID recurses before duplicate validation
- where: src/nuts/preset.ts:162 (presetTree)
- scenario: A strip root `dock` receives a nested strip also named `dock` through `data.children.dock`, for example by copying the dock's ID when adding a sub-dock. The builder reattaches the same data children to the nested dock at every level until the stack overflows. The documented duplicate-ID check in the store builder is never reached.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: seen IDs are recorded without checking for repeated visits
- confidence: sure

## An arrangement lock prevents a preset from restoring saved strategy state
- where: src/nuts/preset.ts:218 (presetToStore)
- scenario: Load a desktop preset with saved positions in `state` and an arrangement lock, such as `lock: true` on the desktop. Registration succeeds, then `setContainerState` throws because the lock is already installed. The store retains the mounted container without its saved state, and loading stops before its descendants are registered.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: saved state restored through the interactive arrangement guard
- confidence: sure

## Preset pins can disagree with the registered child order or bypass a parent's pin policy
- where: src/nuts/preset.ts:212 (presetToStore)
- scenario: Reuse the template test's data child `b` with `pinned: 0` after the existing children `fixed` and `a`. Registration appends `b` in slot 2 while `getPinnedIndex(b)` returns 0. If the parent instead opts out of pinning, registration still stores that pin even though `setPinned` would reject it. Callers can observe a held slot that the node does not occupy or that the parent forbids.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin metadata installed directly without enforcing pin invariants
- confidence: sure

## Flat preset scenarios lose the reveal handles shown by live layouts
- where: src/nuts/preset.ts:238 (presetScenario)
- scenario: Declare a hidden sidebar in a strip with `resizeMode: 'neighbor'` and `overshoot: 'hide'`. The live adapter supplies its ID and position as a hidden item, letting strip emit the reveal handle. The flat fixture drops the sidebar entirely, so running the same preset as a scenario cannot produce or test that handle.
- evidence: read
- severity: medium
- fix: src/nuts/invariants.ts
- size: design
- cause: fixture shape discards hidden-item inputs
- confidence: sure

## The properties panel reports explicitly unlocked panes as locked
- where: src/nuts/preset.ts:315 (presetProperties)
- scenario: Give a pane `lock: { resize: false }` to explicitly enable resizing. The constructor drops the false value and the live pane has no lock, while Properties counts it in the Locked row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lock object presence counted without resolving its axes
- confidence: sure

## Properties omit the share and sticky placements that drive two strip fixtures
- where: src/nuts/preset.ts:260 (presetProperties)
- scenario: View Properties for `emacs-balanced-past-min` or `firefox-100-tabs`. The former exercises shares on all 18 windows and the latter exercises sticky placement on its first three tabs. Both values reach the layout strategy, but the respective placement rows are absent from the generated feature summary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: placement key list omits exercised features
- confidence: sure

## Firefox's pinned tabs do not hold their slots when ordinary tabs are reordered
- where: src/nuts/strip-scenarios.ts:57 (firefoxPinned)
- scenario: In the 100-tab story, drag an ordinary tab to the front of the row ahead of the three icon tabs. Reordering is enabled, and the icon tabs declare sticky scroll offsets only, so the ordinary tab can be inserted ahead of them. The icon tabs are expected to remain in the leading slots as described by the preset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll stickiness configured without held pin slots
- confidence: sure

## Initializing a hidden active tab can choose the wrong fallback tab
- where: src/nuts/preset.ts:220 (presetToStore)
- scenario: Load a stack with children A, B, C in that order, `activeId: 'B'`, `fallback: 'next'`, and B initially hidden. The builder hides B before registering C, so the store chooses A as the fallback. With the declared siblings present when B becomes hidden, the same policy chooses C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initialization triggers fallback before the sibling order is populated
- confidence: sure

## A child's lock object drops unrelated locks from its item template
- where: src/nuts/preset.ts:46 (withTemplate)
- scenario: Give all content panes an item template with `lock: { resize: true }`, then declare one pane with `lock: { hide: true }`. The pane can now be resized because the spread replaces the entire template lock, despite the item contract that child values override defaults key by key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: object-valued locks are omitted from the merge
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/strip-scenarios.ts

<!-- done: 12 findings, files read: 2 -->
