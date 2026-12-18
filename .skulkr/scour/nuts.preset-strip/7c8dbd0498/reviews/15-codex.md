## A preset can place initial focus inside a withheld strip pane
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: Give a strip children `editor` and `preview`, set `config.zoom: 'editor'`, and request `data.initialFocus: 'preview'`. Validation accepts the request and the store focuses the lifecycle-visible preview while strip layout withholds it. A strip with `maxItems: 1` likewise lets a preset focus the second unpinned child even though it is unplaced. Reject withheld targets during initial-focus validation, as for an inactive stack tab.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: initial-focus validation checks stack selection alone
- confidence: sure

## A flow-rendered stack rejects initial focus on a visible sibling
- where: src/nuts/preset.ts:390 (assertPresetInitialFocus)
- scenario: Configure a container with `strategy: 'stack'`, `hints.render: 'flow'`, children `a` and `b`, and `data.initialFocus: 'b'`. The preset throws that `b` is behind `a`, even though flow bypasses stack placement and the store's focus visibility check allows `b`. Accept the requested focus in the flow container.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: line
- cause: stack check ignores flow rendering
- confidence: sure

## Properties omit the active tab written by fallback when the preset starts with the default tab
- where: src/nuts/preset.ts:569 (presetProperties)
- scenario: In a stack with children `a` (hidden) and `b`, set `fallback: 'next'` and leave `activeId` unset. Loading shows both children first, then hiding the default tab `a` writes `activeId: 'b'`. The properties row reports the fallback option but omits the active selection it produced. The same fallback is reported when `activeId: 'a'` is declared explicitly.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: function
- cause: effective configuration is computed only for an authored activeId
- confidence: sure

## Numeric pin conflicts are rejected by the store loader but silently resolved by the declarative preset
- where: src/nuts/preset.ts:332 (presetPinnedOrder)
- scenario: Declare two children with `placement.pinned: 0`. The store loader rejects the collision before registering nodes. The declarative preset uses `presetPinnedOrder`, which keeps the first pin and routes the second child to another slot. An ordinary out-of-range pin such as slot 2 in a two-child container also throws in the loader but gets replaced with a valid slot in the declarative path. Validate numeric pin declarations consistently before projecting their order.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: pin-order prediction bypasses numeric pin validation
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 4 findings, files read: 1 -->
