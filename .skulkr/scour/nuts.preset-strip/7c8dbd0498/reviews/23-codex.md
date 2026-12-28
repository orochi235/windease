## Initial focus can land on a Launchpad icon on an unopened page
- where: src/nuts/preset.ts:300 (presetToStore)
- scenario: Set data.initialFocus to lp-app-36 on the existing launchpad-overflow preset with its default page. The preset validator accepts it because the ancestor strategy is page-grid, and the final focusNode call records the icon as focused because its lifecycle and its ancestors are visible. The pager only mounts the first 35 icons at that point, so the focused icon has no rendered pane. Loading should reject a focus target withheld by the initial page, as it does for a target withheld by a stack or a strip.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts, src/react/stories/presetCode.tsx
- size: design
- cause: focus preflight checks strategy names instead of initial placements
- confidence: sure

## Properties reports an explicit active tab after first-tab fallback clears the selection
- where: src/nuts/preset.ts:492 (loadedConfig)
- scenario: Load a stack with children A and B, activeId A, fallback 'first', and A initially hidden. The store clears activeId, so B is displayed by being first in the visible order. Properties instead prints activeId B because the original config named A and the effective selection is B. The loader retains first-visible behavior, so showing A again selects A, whereas the config shown in Properties would keep B selected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: effective tab substituted for the stored option
- confidence: sure

## A replacement container can inherit saved state from the installation it replaced
- where: src/nuts/preset.ts:331 (presetToStore)
- scenario: Load a preset with saved state on its root. A node.registered listener replaces the newly registered root's empty container with a fresh one under the same strategy ID using removeContainer and ensureContainer, then initializes its state. The root keeps its lifecycle machine, so the loader's lifecycle and strategy ID checks pass and overwrite the replacement's state with the old saved state. The saved state should apply only to the installation created by the preset. The listener completes successfully and introduces no node ID collision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy ID compared instead of installation identity
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/turned-frame.ts

<!-- done: 3 findings, files read: 2 -->
