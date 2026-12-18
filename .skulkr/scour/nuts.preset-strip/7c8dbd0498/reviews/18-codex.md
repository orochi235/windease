## A preset load publishes partial trees and can leave them behind after a throw

- where: src/nuts/preset.ts:449 (presetToStore)
- scenario: Load a root with children a and b into a supplied store. A node.registered listener for a registers an independent node with ID b, as two independently registered features might do. The initial duplicate check has already passed. Loading the preset's b throws, leaving the preset root and a registered and still mounted. A preset load should commit as one operation. Even without a collision, transaction-based history can undo the load one registration or show at a time.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: separate transactions for each load step
- confidence: sure

## Initial focus can land on a pane withheld by strip zoom or capacity

- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: Load a strip with children a and b, config.zoom set to a, and data.initialFocus set to b. Strip lays out a alone, but the preset focuses b because the check only tests hidden flags and literal stacks. A strip with maxItems set to 1 and no pins can also withhold b. The loader should reject a target that the initial arrangement withholds, as it does for a tab behind the active stack tab.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: initial-focus validation only recognizes stack selection
- confidence: sure

## A flow container using the stack strategy ID rejects focus on its later children

- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: Create a preset container with strategy stack, hints.render set to flow, and visible children a and b. Set data.initialFocus to b. The preset rejects b as behind a even though a flow container renders both and the store's effectiveStack excludes flow containers.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: line
- cause: strategy ID checked without render mode
- confidence: sure

## Initial focus treats a collapsed stack child as zoomed

- where: src/nuts/preset.ts:357 (initialPresetStack), src/nuts/preset.ts:366 (initialPresetStack)
- scenario: Pass a Store configured with the built-in collapse() policy. Give a stack an empty container child named tools and a leaf named editor, set zoom to tools and activeId to editor, and request initial focus on editor. The preset rejects editor as behind tools. The real stack ignores zoom on the collapsed tools pane and displays editor. The same unconditional zoom assumption can select a different fallback when a tab is hidden.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx, src/nuts/preset.test.ts
- size: function
- cause: selection prediction omits the collapse policy
- confidence: sure

## Invalid numeric pins are accepted by the declarative preset path

- where: src/nuts/preset.ts:333 (presetPinnedOrder), src/nuts/preset.ts:425 (presetToStore)
- scenario: Shorten a three-pane preset to two panes while keeping a surviving pane's saved pin at index 2. The loader throws PinIndexError, but the JSX path calls presetPinnedOrder, drops the invalid request from the calculation, then emits the pane with a valid pin at its computed slot. Two panes claiming index 0 likewise throw in the loader while JSX silently assigns distinct slots. The preset paths should agree on whether the saved pin declaration is valid.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx, src/nuts/preset.test.ts
- size: function
- cause: inconsistent pin validation between projections
- confidence: sure

## Declarative focus validation predicts a pin that the arrange lock suppresses

- where: src/nuts/preset.ts:347 (initialPresetStack), src/nuts/preset.ts:391 (assertPresetInitialFocus)
- scenario: Declare a stack with lock.arrange, no activeId, and children a then b, with b explicitly pinned at 0. Request initial focus on a. The declarative code rejects a because the predicted order puts b first. React's reconcilePinned deliberately skips pins under the parent's arrange lock, so a would be the first and visible tab. The imperative loader forces pins, so each path needs to validate against the order it will apply.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx, src/react/stories/presetCode.test.tsx
- size: function
- cause: shared focus prediction assumes forced pinning
- confidence: sure

## The properties panel omits a tab selection written by initial fallback

- where: src/nuts/preset.ts:568 (presetProperties)
- scenario: A stack has fallback set to next, no authored activeId, and children a (hidden) then b. On load, a starts as the default active tab and hiding it writes activeId b. The properties row omits activeId because it only projects the settled selection when the authored config already has that key. A preset that explicitly sets activeId a and otherwise loads identically reports activeId b.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: effective config gated on an authored activeId
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 7 findings, files read: 1 -->
