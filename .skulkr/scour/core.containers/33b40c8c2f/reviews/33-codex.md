## Collapse preflight treats a split target as the destination of the moving pane
- where: src/drop-departure.ts:46 (projectDeparture)
- scenario: A visible split target T has autoUnsplit and contains only an autoPrune group W, which contains only the visible source pane S. Split S onto T with a strict width floor of 80px and a collapse policy holding empty containers at 24px. The source lands beside T in the new split wrapper and W prunes, so the surviving T is empty and gets 24px. The projection assumes S lands inside T and replaces it, causing collapseProjection to hide T's record and preflight to accept a split that violates its floor.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: target identity reused as the arrival parent
- confidence: sure

## Projected stack selection loses the promoted default tab
- where: src/collapse.ts:205 (projectCollapseNodes)
- scenario: A stack has no activeId and shows its first visible tab, a group that will auto-unsplit when a pane leaves. A collapse policy for an empty surviving container reads the stack's projected config to decide whether it is the selected tab. Preflight leaves activeId unset, whereas unsplit's transferReplacementSelection writes the survivor's ID even when the old selection was implicit. A policy that uses an explicit selection to keep an empty tab open gets different answers before and after promotion.
- evidence: read
- severity: low
- fix: src/split.ts
- size: function
- cause: projection only transfers explicit selection
- confidence: sure

## Constructor placement aliases let callers change registered pins outside the store
- where: src/constructors.ts:77 (createNode)
- scenario: A host constructs a pane using a reusable placement bag declared as `Record<string, unknown>` with a size, registers it, then adds a `pinned` key when preparing that bag for a saved layout. The registered pane immediately acquires that pin without a matching order update, event, or journal entry. If the bag was edited during a transaction that throws, the pin still survives. The registered record should own its placement independently of the caller's mutable input.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: caller-owned placement stored by reference
- confidence: sure

## DropConfig accepts a fit requirement without enabling cell drops
- where: src/container-config.ts:43 (DropConfig)
- scenario: A grid host passes a typed `DropConfig` of `{ fit: 'refuse' }` to require a valid cell for a dropped pane. Container and the preset shell only register requireCell when cell is true or 'displace', so this configuration accepts an ordinary insertion instead. The type should require an enabled cell mode when fit is set.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: cell-only requirement allowed on the insertion path
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
