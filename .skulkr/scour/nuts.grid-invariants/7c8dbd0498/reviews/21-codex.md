## Initial focus can land on a grid child with no cell
- where: src/nuts/preset-initial.ts:243 (assertPresetInitialFocus)
- scenario: Load a preset with a grid configured with maxItems: 1 and two ordinary one-cell panes, and set initialFocus to the second. Grid layout reports the second pane as unplaced, but the validator walks past the grid and the loader focuses the invisible pane. The preset should reject the withheld focus target before registering nodes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor validation skips grid placement
- confidence: sure

## Strip focus validation ignores space-based withholding
- where: src/nuts/preset-initial.ts:216 (initialPresetStrip)
- scenario: Load a 300px-wide root strip with overflowMode set to 'unplaced', two children with 200px minimum widths, and initialFocus naming the second child. The strip places the first child and withholds the second because it cannot fit. The preset's count-only projection admits both and the loader focuses the withheld pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strip visibility is reduced to zoom and item count
- confidence: sure

## Preset focus validation uses strategy names as layout behavior
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Supply presetToStore with a Store whose strategies register stackStrategy under 'tabs', then load a 'tabs' container with activeId 'editor', children 'editor' and 'preview', and initialFocus 'preview'. The registered strategy withholds 'preview', but validation skips the stack check because the ID is 'tabs', so the preset focuses the undisplayed tab.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: design
- cause: literal strategy IDs replace strategy lookup
- confidence: sure

## Final zoom checks give collapse policies the original stack config
- where: src/nuts/preset-initial.ts:179 (createCollapseCheck)
- scenario: A stack has activeId 'old', fallback 'next', zoom 'tools', and children 'old' (hidden), 'editor', and an empty 'tools' container. A collapse policy collapses empty tools only while parent.config.activeId is 'old'. Hiding 'old' switches activeId to 'editor' and opens the zoomed tools, but preset validation still supplies the authored activeId to the final policy check and accepts initialFocus 'editor'. The loaded layout withholds the focused editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse projection omits simulated fallback config
- confidence: sure

## Stack fallback collapse checks lose earlier sibling hides
- where: src/nuts/preset-initial.ts:148 (initialPresetStack)
- scenario: In a forced load, use stack children in order 'first', 'closed' (hidden), 'old' (hidden), 'editor', and an empty 'tools' container. Configure activeId 'old', fallback 'next', and zoom 'tools'. Let the collapse policy collapse tools when getNode('closed') is hidden. At the real hide of 'old', 'closed' is already hidden and tools is collapsed, so fallback selects 'editor'. The preflight projects 'closed' as visible because tools comes later, skips fallback, and finally predicts 'first'. It rejects the valid initialFocus 'editor'.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a single hide flag stands in for per-node lifecycle state
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 5 findings, files read: 3 -->
