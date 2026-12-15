## An invalid initial focus leaves a partially applied preset in the caller's store
- where: src/nuts/preset.ts:265 (presetToStore)
- scenario: Populate an existing store with a preset whose initialFocus still names a pane renamed in the preset → focusNode throws for the missing ID after the entire preset has been registered and shown. Correcting the ID and retrying then fails on duplicates. The focus target should be validated before mutating the supplied store.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: focus target validated after registration
- confidence: sure

## A preset can focus a pane outside its own tree
- where: src/nuts/preset.ts:265 (presetToStore)
- scenario: An existing store has a focusable pane "editor" and an imported preset keeps initialFocus: "editor" after removing its own editor → the import focuses the existing pane and can raise its ancestors. With a fresh store the same preset throws. The documented initial focus target should resolve to a leaf in the imported tree.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: focus target resolved against the destination store
- confidence: sure

## Initial focus can select a pane the preset has already hidden
- where: src/nuts/preset.ts:265 (presetToStore)
- scenario: Save a workspace with initialFocus set to its editor, then mark the editor or its containing group hidden → preset loading hides it and then focuses the unreachable editor. The load should refuse or skip that focus target so the store does not start with focus in a hidden subtree.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: initial focus ignores effective visibility
- confidence: sure

## An implicit pin can take a slot explicitly reserved for a later sibling
- where: src/nuts/preset.ts:259 (presetToStore)
- scenario: Load a strip with children [toolbar, editor] where toolbar declares pinned: true and editor declares pinned: 0 → toolbar is pinned in slot 0 first, and setPinned routes the editor around it into slot 1. The numeric declaration should reserve its saved slot before the implicit pin claims the resulting position.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: implicit pins applied before explicit slot reservations
- confidence: sure

## Conflicting explicit pin slots are accepted and one pane moves silently
- where: src/nuts/preset.ts:221 (presetToStore)
- scenario: Two generated panes inherit item.placement.pinned: 0 in the same strip → both indices pass the per-pane bounds check, but the second pane quietly lands in slot 1. A preset with two explicit reservations for the same slot should be diagnosed before registering any nodes.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: pin validation checks range without checking sibling conflicts
- confidence: sure

## A partial child lock override discards a boolean template lock
- where: src/nuts/preset.ts:54 (withTemplate)
- scenario: A container supplies item.lock: true to freeze its data panes. One child declares lock: { resize: false } so it can resize → that pane also becomes movable and destroyable. The documented key-by-key override should retain the template's supported axes other than resize.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: only object-to-object locks merge
- confidence: sure

## Leaf nodes accept persisted strategy state that the loader drops
- where: src/nuts/preset.ts:27 (PresetNode)
- scenario: After changing a saved floating container into a plain pane, leave its state field in the preset → it still typechecks and the properties panel reports saved strategy state, but presetToStore discards it because the pane has no container. The node type should require a strategy when state or other container-only options are declared.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: design
- cause: container-only options share the unrestricted node type
- confidence: sure

## The properties panel reports pins that the preset loader deliberately drops
- where: src/nuts/preset.ts:353 (presetProperties)
- scenario: Use a strip with allowsPinning: false and a child declaring pinned: true, as in the preset tests → the panel says the preset exercises placement.pinned even though the loader suppresses it and no pane holds a slot. The same counter treats pinned: false as an exercised pin.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: pin count tests key presence without applying pin policy
- confidence: sure

## The properties panel counts a pane as locked with no effective lock axes
- where: src/nuts/preset.ts:359 (presetProperties)
- scenario: Reuse a shared lock bag containing only accept: true on a leaf → the store drops accept because the leaf cannot receive children, but the properties panel reports a locked pane. It should count the axes that survive capability normalization.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: lock count uses raw declarations instead of capability-aware locks
- confidence: sure

The listed path `src/nuts/strip-scenarios.ts` is absent from the frozen commit. Its current entry point at `src/nuts/strip-scenarios/index.ts` was read for context.

## Files read

src/nuts/preset.ts

<!-- done: 9 findings, files read: 1 -->
