## A rename of strategy state can suppress an unrelated floating-position transfer
- where: src/store/replace-slot.ts:85 (captureSlot)
- scenario: Register a custom desktop strategy that stores its window positions in placement like desktopStrategy and keeps a selected window ID in strategy state. Its renameChild correctly renames that ID. Stack onto the selected window when its corner is implicit and a same-row source's departure changes the cascade. The wrapper takes the new cascade corner because the selection-state rename suppresses float.place entirely. The replacement should inherit both the selected ID and the original corner.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/replace-slot.ts
- size: design
- cause: any renamed state is treated as a transferred float position
- confidence: sure

## Headless natural-size changes can leave a cached slot replacement stale
- where: src/store/replace-slot.ts:150 (captureRow)
- scenario: A headless renderer calls runStrategyForContainer with measurements for a content-sized floating pane, then a drag trial captures the pane's slot. The renderer runs layout again with the same viewport and different measurements before probing the same drop. noteHeadlessStrategy replaces the natural-size map with a copy, but the trial's size check still reads the map captured by the first captureRow call. The trial can reuse the old wrapper size and geometry even though a fresh replacement reads the latest measurements.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: trial size check closes over an old layout context
- confidence: sure

## Pinning a destroyed child succeeds when it is already at the requested index
- where: src/store/pins.ts:37 (setPinned)
- scenario: With two registered siblings, destroy the first through its registered lifecycle machine without unregistering it. setPinned(first, 1) rejects the destroyed source through reorderInParent, but setPinned(first, 0) writes a pin and emits node.pinnedChanged. A destroyed child can then reserve a slot against live siblings until it is unregistered. Both calls should reject the destroyed source.
- evidence: read
- severity: low
- fix: src/store/pins.ts
- size: line
- cause: source lifecycle guard only runs on relocation
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 3 findings, files read: 5 -->
