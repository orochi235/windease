## Initial focus can land on a pane withheld by strip zoom
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: A strip has visible children editor and inspector, sets config.zoom to editor, and requests initialFocus on inspector. The validator only checks stack ancestors, so the loader successfully focuses inspector even though strip zoom renders only editor. It should reject the withheld focus target, as it does for a tab withheld by stack zoom.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: ancestor visibility validation only handles stacks
- confidence: sure

## A registration listener can make preset loading throw after partially installing the tree
- where: src/nuts/preset.ts:452 (presetToStore)
- scenario: On node.registered for the preset root, a supplied store's listener registers its own pane under that root using the ID of a forthcoming preset child. The preflight already passed, so the next registration for that child throws DuplicateNodeError. The root, the listener's pane, and any earlier preset registrations survive the failed load. The preset install should commit as a unit or leave the supplied store unchanged on failure.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: separate commits expose preset construction after duplicate preflight
- confidence: sure

## A flow container with a stack strategy ID rejects focus on a visible pane
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: A preset declares a stack with hints.render set to 'flow' and children editor and inspector, then requests initialFocus on inspector. Zone bypasses strategy layout for flow containers, so both panes render. The validator still runs stack selection and throws because editor is first. Both loading paths should permit the visible inspector to receive focus.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: line
- cause: strategy ID checked without the flow hint
- confidence: sure

## Numeric pin conflicts produce different results in the imperative and declarative preset paths
- where: src/nuts/preset.ts:333 (presetPinnedOrder)
- scenario: Give two panes in a strip placement.pinned of 0. The imperative loader throws pin-slot-conflict. The declarative preset path calls presetPinnedOrder, which shifts the second pane into another slot and emits JSX that pins it there. The same two slot declarations should be validated consistently before either path uses them.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: function
- cause: shared order projection routes conflicting reservations around one another
- confidence: sure

## Property rows omit an active tab written by initial fallback
- where: src/nuts/preset.ts:568 (presetProperties)
- scenario: A stack declares fallback 'next', leaves activeId unset, and starts with its first of two tabs hidden. Loading shows both, then hides the first tab and writes the second tab's ID into activeId. The properties row omits the activeId because it only computes the effective tab if the original config named one. It should report the activeId that the preset's own fallback writes.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: function
- cause: effective selection gated on the declared activeId
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 5 findings, files read: 1 -->
