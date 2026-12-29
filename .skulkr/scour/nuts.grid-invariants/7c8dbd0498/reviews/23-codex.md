## Initial focus can land on a strip pane withheld by its pixel budget
- where: src/nuts/preset-initial.ts:216 (initialPresetStrip)
- scenario: Load a 300px-wide horizontal strip with overflowMode 'unplaced', two panes with a 200px minimum width each, and initialFocus on the second pane. The preflight admits both by count and approves focusing the second, but placedOf leaves it unplaced because both floors cannot fit. The preset should reject the same focus target its layout withholds.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: count-only projection of strip admission
- confidence: sure

## A collapse policy sees the stack's original config after fallback changes it
- where: src/nuts/preset-initial.ts:185 (createCollapseCheck)
- scenario: Load a stack with activeId 'old', fallback 'next', and zoom 'tools'. Its children in order are hidden 'old', visible 'editor', and an empty 'tools' group. Supply a collapse policy that collapses 'tools' while the parent config selects 'old' and leaves it open otherwise. Hiding 'old' selects 'editor', so 'tools' opens and takes over the stack. The preflight computes the same fallback but evaluates the final zoom against the original parent config, approves initialFocus 'editor', and the loaded stack withholds that editor.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: collapse projection ignores simulated config writes
- confidence: sure

## Initial focus validation skips containers that withhold children outside the stack and strip IDs
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Load a grid with cols 2, maxItems 1, and children 'first' and 'second' in that order. With initialFocus 'second', the validator approves and presetToStore focuses it even though grid admission only places 'first'. The stack and strip preflight already rejects the equivalent target withheld by those strategies. A registered stack under a custom strategy ID also bypasses the check.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: visibility preflight dispatches on two literal strategy IDs
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 3 findings, files read: 3 -->
