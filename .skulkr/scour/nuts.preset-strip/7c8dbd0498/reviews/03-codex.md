## A duplicate child ID can leave an incomplete preset in the caller's store
- where: src/nuts/preset.ts:191 (presetToStore)
- scenario: Load two presets with distinct roots and a shared pane ID, such as two product views that each have an `editor` pane → registration of the second root succeeds before registration of its pane throws. The failed load should leave the supplied store unchanged. A repeated ID within one preset, as in the duplicate-ID test, likewise throws after earlier nodes have been registered.
- evidence: read
- severity: medium
- size: function
- cause: duplicate checks interleaved with registration
- confidence: sure

## A preset cannot restore a saved state or hidden status together with its matching lock
- where: src/nuts/preset.ts:215 (presetToStore)
- scenario: Save an arranged container and declare `state` and `lock: { arrange: true }` to keep it fixed, or declare `hidden: true` and `lock: { hide: true }` on a hidden pane → the constructor installs the lock before the loader sets the state or hides the pane. The store throws and leaves the node registered, with the hidden pane visible. Initial state should be installed even when later gestures are locked.
- evidence: read
- severity: medium
- size: function
- cause: restoration runs under the restored locks
- confidence: sure

## Loading a pin can leave the pane in a different slot from the slot it claims
- where: src/nuts/preset.ts:211 (presetToStore)
- scenario: Move the declaration of acme's `main.c` above `mkfile` in the preset while keeping its saved `pinned: 4` → the store appends the pane in declaration order at index 1, but `getPinnedIndex` reports 4. The initial layout should agree with the held slot. The same raw placement write also installs pins under `allowsPinning: false`, which `setPinned` would reject.
- evidence: read
- severity: medium
- size: function
- cause: pins copied as raw placement without applying the pin invariant
- confidence: sure

## A preset with hidden panes loses its reveal handles in the flat scenario
- where: src/nuts/preset.ts:239 (presetScenario)
- scenario: Save the VS Code preset after hiding Explorer and declare that pane `hidden: true` → loading the store for the story produces a reveal handle at the hidden sidebar's slot. Running its flat scenario removes the pane and its slot, so strip cannot emit the handle. The two paths should exercise the same layout for the saved tree.
- evidence: read
- severity: medium
- fix: src/nuts/invariants.ts
- size: design
- cause: flat scenario has no hidden-slot input
- confidence: sure

## The Properties tab omits the placement features exercised by two strip presets
- where: src/nuts/preset.ts:260 (presetProperties)
- scenario: Inspect Properties for the 100-tab Firefox preset or balanced Emacs preset → the former lists pixel sizes but omits the three sticky tabs, and the latter omits the shares on all 18 panes. Those rows should identify the placement features the examples exercise.
- evidence: read
- severity: low
- size: line
- cause: placement property list predates sticky panes and shares
- confidence: sure

## Firefox's ordinary tabs can be dragged ahead of its pinned tabs
- where: src/nuts/strip-scenarios.ts:59 (firefoxPinned)
- scenario: In the 100-tab preset at its starting scroll position, drag the first ordinary tab before the first pinned tab → the store can put it in slot 0 because the pinned tabs only declare stickiness and a fixed size. Stickiness affects their scroll position without reserving their order slots. Ordinary tabs should stay after the pinned section.
- evidence: read
- severity: medium
- size: line
- cause: sticky placement without held order slots
- confidence: sure

## Clicking a Firefox tab leaves the old tab highlighted
- where: src/nuts/strip-scenarios.ts:682 (Firefox presets)
- scenario: Open the 100-tab story and click Tab 1, or open the three-tab story and click Tab 2 → the original tab remains selected visually because the class mapping is static and the story chrome has no selection handler. The description says clicking a tab switches to it, so the selected style should move to the clicked tab.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: selected class is fixed at preset construction
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/strip-scenarios.ts

<!-- done: 7 findings, files read: 2 -->
